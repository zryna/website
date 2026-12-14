export const maxLength = 512;

function verifyCalculation(ok) {
	if (!ok) throw new Error('Unexpected result from the integer module');
}

const reject = (code, field) => ({ ok: false, error: field ? { code, field } : { code } });

async function loadLinear(read) {
	const bytes = await read('linear-f36c003f.wasm');
	verifyCalculation(bytes.byteLength === 2218);
	const copy = new Uint8Array(bytes).slice();
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
	const hash = Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('');
	verifyCalculation(hash === 'f36c003f990fb4b54e2f08f64a0e8b27a39557a23a96aaf0212dc09ad8ae5e9c');
	const module = await WebAssembly.compile(copy);
	verifyCalculation(WebAssembly.Module.imports(module).length === 0);
	const model = new WebAssembly.Instance(module).exports;
	verifyCalculation(Object.keys(model).sort().join() === 'linearInput,linearStatus,matchesInput');
	return model;
}

function validate(line, record) {
	const required = ['a', 'b', 'c'];
	const keys = [...line.matchAll(/"([^"]*)"\s*:/g)].map((m) => m[1]);
	if (keys.length !== new Set(keys).size) return reject('duplicate');
	if (Object.keys(record).some((k) => !['op', 'a', 'b', 'c', 'x'].includes(k)))
		return reject('unexpected');
	const literals = line
		.replace(/"[^"]*"/g, '')
		.split(/[{}:,\s]+/)
		.filter(Boolean);
	if (literals.some((n) => !/^(?:0|-?[1-9][0-9]*)$/.test(n))) return reject('integer');
	for (const field of [...required, 'x']) {
		if (!Object.hasOwn(record, field)) {
			if (field === 'x') continue;
			return reject('missing', field);
		}
		const n = record[field];
		if (!Number.isInteger(n)) return reject('integer', field);
		if (n < -2147483648 || n > 2147483647) return reject('range', field);
	}
}

function linear(model, { op, a, b, c, x }) {
	const status = ['none', 'one', 'all', 'outside'][model.linearStatus(a, b, c)];
	const result = { ok: true, op, status };
	// Reconstruct the full difference independently, including a possible 33rd bit.
	const multiplier = BigInt(a);
	const delta = BigInt(c) - BigInt(b);
	if (a === 0) {
		verifyCalculation(status === (delta === 0n ? 'all' : 'none'));
	} else if (delta % multiplier !== 0n) {
		verifyCalculation(status === 'none');
	} else {
		const solution = delta / multiplier;
		if (solution < -2147483648n || solution > 2147483647n) {
			verifyCalculation(status === 'outside');
		} else {
			verifyCalculation(status === 'one');
			result.value = model.linearInput(a, b, c);
			verifyCalculation(multiplier * BigInt(result.value) === delta);
			verifyCalculation(model.matchesInput(a, b, c, result.value) === 1);
		}
	}
	if (x !== undefined) {
		const match = model.matchesInput(a, b, c, x);
		verifyCalculation(match === Number(multiplier * BigInt(x) === delta));
		result.matches = match === 1;
	}
	return result;
}

export async function createCalculator(read, equations, readings) {
	const [arithmetic, fit, model] = await Promise.all([
		equations(read),
		readings(read),
		loadLinear(read),
	]);
	return (line) => {
		if (typeof line !== 'string' || line.length > maxLength) return reject('length');
		if (/[^\x20-\x7e\t\r]|\\/.test(line)) return reject('syntax');
		let record;
		try {
			record = JSON.parse(line);
		} catch {
			return reject('syntax');
		}
		if (!record || Array.isArray(record) || typeof record !== 'object') return reject('shape');
		if (record.op === 'fit') return fit(line);
		if (record.op !== 'linear') return arithmetic(line);
		return validate(line, record) ?? linear(model, record);
	};
}
