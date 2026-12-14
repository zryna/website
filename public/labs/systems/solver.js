// One flat record, six bounded signed coefficients and no rounding.
export const maxLength = 512;
const fields = ['a', 'b', 'c', 'd', 'e', 'f'];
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
	if (!record || typeof record !== 'object' || Array.isArray(record)) return failure('shape');
	const keys = [...line.matchAll(/"([^"]*)"\s*:/g)].map((match) => match[1]);
	if (keys.length !== new Set(keys).size) return failure('duplicate');
	if (record.op !== 'system') return failure('operation');
	if (Object.keys(record).some((key) => key !== 'op' && !fields.includes(key)))
		return failure('unexpected');
	// Inspect the original spellings before accepting values converted by JSON.parse.
	const tokens = line
		.replace(/"[^"]*"/g, '')
		.split(/[{}:,\s]+/)
		.filter(Boolean);
	if (tokens.some((s) => !/^(?:0|-?[1-9][0-9]*)$/.test(s))) return failure('integer');
	for (const key of fields) {
		if (!Object.hasOwn(record, key)) return failure('missing', key);
		const n = record[key];
		if (!Number.isInteger(n)) return failure('integer', key);
		if (Math.abs(n) > 32767) return failure('range', key);
	}
	return { ok: true, values: fields.map((k) => record[k]) };
}

function check(ok) {
	if (!ok) throw new Error('Cannot verify this system');
}

function gcd(x, y) {
	let a = Math.abs(x),
		b = Math.abs(y);
	while (b) [a, b] = [b, a % b];
	return a;
}

// Two parallel lines agree only if they have the same offset after normalization.
// A row with a zero normal either adds no constraint or is a contradiction.
function classify([a, b, c, d, e, f]) {
	const left = gcd(a, b),
		right = gcd(d, e);
	if ((!left && c) || (!right && f)) return 'none';
	if (!left && !right) return 'all';
	if (!left || !right) return 'line';
	const k = (a || b) < 0 ? -left : left,
		m = (d || e) < 0 ? -right : right;
	if (a / k !== d / m || b / k !== e / m) return 'one';
	return c * m === f * k ? 'line' : 'none';
}

function fraction(n, d) {
	check(d > 0 && gcd(n, d) === 1);
	return { n, d };
}

function calculate(model, values) {
	const status = ['none', 'one', 'line', 'all'][model.systemStatus(...values)];
	check(status === classify(values));
	const answer = { ok: true, op: 'system', status };
	const [a, b, c, d, e, f] = values;
	if (status === 'line')
		return { ...answer, constraint: a || b ? { a, b, c } : { a: d, b: e, c: f } };
	if (status !== 'one') return answer;
	const x = fraction(model.xNumerator(...values), model.xDenominator(...values));
	const y = fraction(model.yNumerator(...values), model.yDenominator(...values));
	// A valid denominator can exceed two billion. Cross products require wider integers.
	const [p, q, r, s] = [x.n, x.d, y.n, y.d].map(BigInt);
	for (const [u, v, w] of [
		[a, b, c],
		[d, e, f],
	]) {
		check(BigInt(u) * p * s + BigInt(v) * r * q === BigInt(w) * q * s);
	}
	return { ...answer, x, y };
}

export async function createSolver(read) {
	const bytes = await read('system-cfc65029.wasm');
	check(bytes.byteLength === 2392);
	const copy = new Uint8Array(bytes).slice();
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
	const hex = Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('');
	check(hex === 'cfc65029b0d479a6d7d28d639718bb5cf503f3e6208be3006802b10595322030');
	const module = await WebAssembly.compile(copy);
	check(WebAssembly.Module.imports(module).length === 0);
	const model = new WebAssembly.Instance(module).exports;
	const names = ['systemStatus', 'xDenominator', 'xNumerator', 'yDenominator', 'yNumerator'];
	check(Object.keys(model).sort().join() === names.join());
	return (line) => {
		const parsed = parseRecord(line);
		return parsed.ok ? calculate(model, parsed.values) : parsed;
	};
}
