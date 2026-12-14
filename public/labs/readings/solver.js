// One flat, bounded input record. Positions enter as counts of half-centimetres.
export const maxLength = 512;
const time = [0, 20];
const reading = [-3000, 3000];
const bounds = { t1: time, h1: reading, t2: time, h2: reading, at: time };
const failure = (code, field) => ({ ok: false, error: field ? { code, field } : { code } });

function parseRecord(line) {
	if (typeof line !== 'string' || line.length > maxLength) return failure('length');
	if (/[^\x20-\x7e\t\r]|\\/.test(line)) return failure('syntax');
	let record;
	try {
		record = JSON.parse(line);
	} catch {
		return failure('syntax');
	}
	if (!record || Array.isArray(record) || typeof record !== 'object') return failure('shape');
	const keys = [...line.matchAll(/"([^"]*)"\s*:/g)].map((match) => match[1]);
	if (keys.length !== new Set(keys).size) return failure('duplicate');
	if (record.op !== 'fit') return failure('operation');
	for (const key of Object.keys(record)) {
		if (key !== 'op' && !Object.hasOwn(bounds, key)) return failure('unexpected');
	}
	// Reject nearly integral decimals before rounding could hide a fractional input.
	const tokens = line
		.replace(/"[^"]*"/g, '')
		.split(/[{}:,\s]+/)
		.filter(Boolean);
	if (tokens.some((t) => !/^(?:0|-?[1-9][0-9]*)$/.test(t))) return failure('integer');
	for (const [key, [min, max]] of Object.entries(bounds)) {
		if (!Object.hasOwn(record, key)) return failure('missing', key);
		const n = record[key];
		if (!Number.isInteger(n)) return failure('integer', key);
		if (n < min || n > max) return failure('range', key);
	}
	return { ok: true, record };
}

function check(condition) {
	if (!condition) throw new Error('Unable to verify the motion calculation');
}

function fraction(n, d) {
	check(d > 0);
	let x = Math.abs(n);
	let y = d;
	while (y) [x, y] = [y, x % y];
	check(x === 1);
	return { n, d };
}

// Substitute the two coefficients back into x(t) = vt + at²/2 using integers.
function verify(v, a, seconds, position) {
	const t = BigInt(seconds);
	const [p, q, r, s, n, d] = [v.n, v.d, a.n, a.d, position.n, position.d].map(BigInt);
	check((2n * t * p * s + t * t * r * q) * d === 2n * n * q * s);
}

function calculate(model, { op, t1, h1, t2, h2, at }) {
	const inputs = [t1, h1, t2, h2];
	const status = ['none', 'one', 'many'][model.fitStatus(...inputs)];
	const conflict = (!t1 && h1 !== 0) || (!t2 && h2 !== 0) || (t1 === t2 && h1 !== h2);
	check(status === (conflict ? 'none' : t1 && t2 && t1 !== t2 ? 'one' : 'many'));
	const result = { ok: true, op, status };
	if (status !== 'one') return result;
	const v = fraction(model.velocityNumerator(...inputs), model.velocityDenominator(...inputs));
	const a = fraction(
		model.accelerationNumerator(...inputs),
		model.accelerationDenominator(...inputs),
	);
	const x = fraction(
		model.positionNumerator(...inputs, at),
		model.positionDenominator(...inputs, at),
	);
	verify(v, a, t1, { n: h1, d: 2 });
	verify(v, a, t2, { n: h2, d: 2 });
	verify(v, a, at, x);
	return {
		...result,
		velocityCmPerSecond: v,
		accelerationCmPerSecond2: a,
		at,
		positionCm: x,
	};
}

export async function createSolver(read) {
	const bytes = await read('fit-04af0dbb.wasm');
	check(bytes.byteLength === 2934);
	const copy = new Uint8Array(bytes).slice();
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
	const hex = Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('');
	check(hex === '04af0dbb8feab981ac73a5117957b867754d864979ab1a45294adb86e761e5ec');
	const module = await WebAssembly.compile(copy);
	check(WebAssembly.Module.imports(module).length === 0);
	const model = new WebAssembly.Instance(module).exports;
	const names = [
		'accelerationDenominator',
		'accelerationNumerator',
		'fitStatus',
		'positionDenominator',
		'positionNumerator',
		'velocityDenominator',
		'velocityNumerator',
	];
	check(Object.keys(model).sort().join() === names.join());
	return (line) => {
		const parsed = parseRecord(line);
		return parsed.ok ? calculate(model, parsed.record) : parsed;
	};
}
