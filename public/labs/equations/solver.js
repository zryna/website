// This adapter validates one flat request, then checks the answers returned by the two modules.
export const programs = [
	{
		file: 'equations-0a95f337.wasm',
		bytes: 1507,
		hash: '0a95f337668e05a2db317694ef1d5b22cf556604e73523d45c757ea0c00f7eef',
		names: ['evaluate', 'firstRoot', 'lastRoot', 'rootCount'],
	},
	{
		file: 'motion-15275256.wasm',
		bytes: 1201,
		hash: '15275256f2823ee8a223b5545738ae63e22f6a07d3e3345b3dd3e0c35e2322af',
		names: ['halfCentimeters', 'initialVelocity', 'missingAddend', 'sumMatches'],
	},
];

const i32 = [-2147483648, 2147483647];
const small = [-1000, 1000];
const initial = [-100, 100];
const acceleration = [-10, 10];
const seconds = [0, 60];
const coefficients = { a: small, b: small, c: small };

export const operations = {
	addend: { known: i32, total: i32 },
	evaluate: { ...coefficients, x: small },
	roots: { ...coefficients, target: i32, low: small, high: small },
	position: { initial, acceleration, seconds },
	velocity: { targetHalfCm: i32, acceleration, seconds },
	time: { initial, acceleration, targetHalfCm: i32 },
};

export const maxLength = 512;
const invalid = (code, field) => ({ ok: false, error: field ? { code, field } : { code } });

function decode(line) {
	if (typeof line !== 'string' || line.length > maxLength) return invalid('length');
	if (/[^\x20-\x7e\t\r\n]|\\/.test(line)) return invalid('syntax');
	let value;
	try {
		value = JSON.parse(line);
	} catch {
		return invalid('syntax');
	}
	if (!value || Array.isArray(value) || typeof value !== 'object') return invalid('shape');
	// Quoted escapes are excluded so duplicate keys cannot be hidden behind another spelling.
	const keys = [...line.matchAll(/"([^"]*)"\s*:/g)].map((match) => match[1]);
	if (keys.length !== new Set(keys).size) return invalid('duplicate');
	const { op } = value;
	if (typeof op !== 'string' || !Object.hasOwn(operations, op)) return invalid('operation');
	const bounds = operations[op];
	if (Object.keys(value).some((k) => k !== 'op' && !Object.hasOwn(bounds, k))) {
		return invalid('unexpected');
	}
	// Check the decimal spelling as well. A long fraction can round to an integer in JavaScript.
	const literals = line
		.replace(/"[^"]*"/g, '')
		.split(/[{}:,\s]+/)
		.filter(Boolean);
	if (literals.some((n) => !/^(?:0|-?[1-9][0-9]*)$/.test(n))) return invalid('integer');
	for (const [key, [min, max]] of Object.entries(bounds)) {
		if (!Object.hasOwn(value, key)) return invalid('missing', key);
		if (!Number.isInteger(value[key])) return invalid('integer', key);
		if (value[key] < min || value[key] > max) return invalid('range', key);
	}
	if (op === 'roots' && value.low > value.high) return invalid('order', 'high');
	return { ok: true, value };
}

function requireMatch(condition) {
	if (!condition) throw new Error('Inconsistent module result');
}

async function load(program, read) {
	const bytes = await read(program.file);
	requireMatch(bytes.byteLength === program.bytes);
	const snapshot = new Uint8Array(bytes).slice();
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', snapshot));
	const hash = Array.from(digest, (v) => v.toString(16).padStart(2, '0')).join('');
	requireMatch(hash === program.hash);
	const module = await WebAssembly.compile(snapshot);
	requireMatch(WebAssembly.Module.imports(module).length === 0);
	const exports = new WebAssembly.Instance(module).exports;
	requireMatch(Object.keys(exports).sort().join() === program.names.join());
	return exports;
}

function solutions(op, values, all = false) {
	const count = values.length;
	if (all) return { ok: true, op, status: 'all', count, interval: [values[0], values.at(-1)] };
	requireMatch(count <= 2);
	return { ok: true, op, status: ['none', 'one', 'two'][count], count, values };
}

function roots(poly, op, a, b, c, target, low, high, simulate) {
	const args = [a, b, c, target, low, high];
	const count = poly.rootCount(...args);
	const first = poly.firstRoot(...args);
	const last = poly.lastRoot(...args);
	const hits = [];
	for (let x = low; x <= high; x++) {
		const value = poly.evaluate(a, b, c, x);
		if (simulate) requireMatch(simulate(x) === value);
		if (value === target) hits.push(x);
	}
	requireMatch(
		count === hits.length && first === (hits[0] ?? 1001) && last === (hits.at(-1) ?? 1001),
	);
	return solutions(op, hits, a === 0 && b === 0 && c === target);
}

function compute(poly, motion, request) {
	const {
		op,
		a,
		b,
		c,
		x,
		target,
		low,
		high,
		known,
		total,
		initial,
		acceleration,
		seconds,
		targetHalfCm,
	} = request;
	switch (op) {
		case 'addend': {
			const answer = motion.missingAddend(known, total);
			requireMatch(motion.sumMatches(known, answer, total) === 1);
			return { ...solutions(op, [answer]), wrapped: total - known !== answer };
		}
		case 'evaluate':
			return { ok: true, op, status: 'value', value: poly.evaluate(a, b, c, x) };
		case 'roots':
			return roots(poly, op, a, b, c, target, low, high);
		case 'position': {
			const value = motion.halfCentimeters(initial, acceleration, seconds);
			requireMatch(value === poly.evaluate(acceleration, 2 * initial, 0, seconds));
			return { ok: true, op, status: 'value', value };
		}
		case 'velocity': {
			const speed = motion.initialVelocity(targetHalfCm, acceleration, seconds);
			const matches = [];
			for (let v = -100; v <= 100; v++) {
				if (motion.halfCentimeters(v, acceleration, seconds) === targetHalfCm) matches.push(v);
			}
			requireMatch(speed === (matches.length === 201 ? 103 : (matches[0] ?? 101)));
			return solutions(op, matches, speed === 103);
		}
		case 'time':
			return roots(poly, op, acceleration, 2 * initial, 0, targetHalfCm, 0, 60, (t) =>
				motion.halfCentimeters(initial, acceleration, t),
			);
		default:
			throw new Error('Unrecognized operation');
	}
}

export async function createSolver(read) {
	const [poly, motion] = await Promise.all(programs.map((program) => load(program, read)));
	return (line) => {
		const input = decode(line);
		return input.ok ? compute(poly, motion, input.value) : input;
	};
}
