const names = ['javascript', 'webassembly', 'all'];
const decimal = /^[-+]?\d{1,10}$/;
const number = (text) =>
	text.replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 2406)).replace(/^−/, '-');

export function predict(row, raw) {
	const token = number(raw.trim()).toLowerCase();
	if (row.expected.type === 'bool') {
		if (token !== 'true' && token !== 'false') return 'boolean';
		return String(row.expected.value) === token ? 'right' : 'again';
	}
	if (!decimal.test(token)) return 'integer';
	return Number(token) === row.expected.value ? 'right' : 'again';
}

// Only the shipped rows and these fixed targets can supply command arguments.
// Pasted output and answer text never appear on the command line.
export function instruction(row, target, attempt) {
	if (
		!names.includes(target) ||
		!Number.isSafeInteger(attempt) ||
		attempt < 1 ||
		!/^example-(?:0[1-9]|[1-6]\d|70)$/.test(row.name) ||
		!['math-lab', 'measure-lab'].includes(row.project) ||
		!/^src\/[a-z]+\.zry$/.test(row.entry) ||
		!/^[a-z][A-Za-z]+$/.test(row.export) ||
		!Array.isArray(row.args) ||
		row.args.length < 1 ||
		row.args.length > 6 ||
		row.args.some((n) => !Number.isInteger(n) || n < -2147483648 || n > 2147483647)
	) {
		throw new Error('Unexpected exercise');
	}
	const stem = ['practice', target[0], row.name.slice(-2), attempt].join('-');
	const command = [
		'zryna',
		'run',
		row.entry,
		'--project-root',
		row.project,
		'--profile',
		'control-flow-v1',
		'--target',
		target,
		'--name',
		stem,
		'--export',
		row.export,
		...row.args.map((n) => '--arg=i32:' + n),
		'--json',
	].join(' ');
	return { stem, command };
}

function sameValue(actual, expected) {
	if (actual === expected) return true;
	if (
		actual === null ||
		typeof actual !== 'object' ||
		typeof expected !== 'object' ||
		Array.isArray(actual) !== Array.isArray(expected)
	)
		return false;
	const keys = Object.keys(expected);
	return (
		Object.keys(actual).length === keys.length &&
		keys.every((key) => Object.hasOwn(actual, key) && sameValue(actual[key], expected[key]))
	);
}

export function compareRun(row, target, attempt, text) {
	if (typeof text !== 'string' || !text.trim() || text.length > 16384) return 'paste';
	let doc;
	try {
		doc = JSON.parse(text);
	} catch {
		return 'syntax';
	}
	if (doc?.ok === false) {
		return doc.diagnostics?.[0]?.code === 'ZRYNA-C1009' ? 'duplicate' : 'failed';
	}
	if (doc?.ok !== true || doc.command !== 'run' || doc.version !== 1) return 'shape';
	const { stem } = instruction(row, target, attempt);
	const manifest = '.zryna/out/' + stem + '.run/zryna-manifest-v2.json';
	if (doc.manifest !== manifest) return 'other';
	const targets = target === 'all' ? ['javascript', 'webassembly', 'native'] : [target];
	const results = targets.map((name) => ({
		target: name,
		outcome: { kind: 'returned', value: row.expected },
	}));
	const expected = { version: 1, command: 'run', diagnostics: [], ok: true, manifest, results };
	if (!sameValue(doc, expected)) return 'different';
	// A matching fixed response has only space-free ASCII strings and integer literals.
	// Compare after the bounded shape check so duplicate keys and rounded reals cannot pass.
	if (text.replace(/\s/g, '') !== JSON.stringify(doc)) return 'spelling';
	return 'match';
}
