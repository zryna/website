// The guide translates small equations into the existing integer roots request.
// Keep a second representation for substituting into the two original expressions.
const magnitude = 1_000_000_000_000n;
const decimal = (s) =>
	s.replace(/[०-९]/g, (ch) => String(ch.charCodeAt(0) - 0x966)).replaceAll('−', '-');

class InputProblem extends Error {
	constructor(code, at, field = 'equation') {
		super(code);
		this.detail = { code, field, position: at + 1 };
	}
}

function endpoint(raw, field) {
	const text = typeof raw === 'string' ? raw : Number.isSafeInteger(raw) ? String(raw) : '';
	if (text.length > 16) throw new InputProblem('endpoint', 0, field);
	const s = decimal(text);
	const bad = s.search(/[^0-9+ \t-]/);
	if (!/^[ \t]*[+-]?[0-9]+[ \t]*$/.test(s) || Math.abs(Number(s)) > 1000)
		throw new InputProblem('endpoint', Math.max(0, bad), field);
	return Number(s) || 0;
}

function node(terms, value, at) {
	if (terms.some((n) => n < -magnitude || n > magnitude)) throw new InputProblem('size', at);
	return { terms, value };
}

function combine(left, right, op, at) {
	// Store coefficients in descending order. Reject degree overflow before truncation.
	const [a, b, c] = left.terms,
		[u, v, w] = right.terms;
	if (op === '*') {
		if (a * u !== 0n || a * v + b * u !== 0n) throw new InputProblem('degree', at);
		return node(
			[a * w + b * v + c * u, b * w + c * v, c * w],
			(x) => left.value(x) * right.value(x),
			at,
		);
	}
	const sign = op === '+' ? 1n : -1n;
	return node(
		[a + sign * u, b + sign * v, c + sign * w],
		(x) => left.value(x) + sign * right.value(x),
		at,
	);
}

function readEquation(input) {
	if (typeof input !== 'string' || input.length > 128) throw new InputProblem('length', 128);
	const s = decimal(input).replace(/[X?]/g, 'x').replace(/[×·]/g, '*');
	let i = 0;
	const problem = (code, at = i) => {
		throw new InputProblem(code, at);
	};
	function peek() {
		while (s[i] === ' ' || s[i] === '\t') i++;
		const c = s[i] ?? '';
		if (!'0123456789x()+-*^²='.includes(c)) problem('symbol');
		return c;
	}
	function factor(depth) {
		const signed = peek() === '-' || peek() === '+';
		const signAt = i;
		const negate = signed && s[i] === '-';
		if (signed) i++;
		const c = peek();
		const start = i;
		let item,
			numeric = false;
		if (c === 'x') {
			i++;
			item = node([0n, 1n, 0n], (x) => x, start);
		} else if (c === '(') {
			if (depth >= 8) problem('depth');
			i++;
			item = sum(depth + 1);
			if (peek() !== ')') problem('close');
			i++;
		} else if (/[0-9]/.test(c)) {
			while (i < s.length && /[0-9]/.test(s[i])) i++;
			const n = BigInt(s.slice(start, i));
			item = node([0n, 0n, n], () => n, start);
			numeric = true;
		} else problem('term');
		if (peek() === '²' || peek() === '^') {
			const at = i;
			if (s[i++] === '^') {
				if (peek() !== '2' || /[0-9]/.test(s[i + 1] ?? '')) problem('square', at);
				i++;
			}
			const original = item;
			const square = combine(original, original, '*', at);
			// Evaluate a nested square once per level, even for a constant subexpression.
			item = node(square.terms, (x) => original.value(x) ** 2n, at);
			numeric = false;
			if (peek() === '²' || peek() === '^') problem('square');
		}
		if (negate) {
			const original = item;
			item = node(
				original.terms.map((n) => -n),
				(x) => -original.value(x),
				signAt,
			);
		}
		return { item, numeric };
	}
	function product(depth) {
		let { item, numeric } = factor(depth);
		for (;;) {
			const next = peek();
			// Allow 2x, x(x+1), 3(x-1) and (x-1)(x+1). Never join two numbers.
			if (next !== '*' && next !== '(' && !(next === 'x' && numeric)) return item;
			const at = i;
			if (next === '*') i++;
			const right = factor(depth);
			item = combine(item, right.item, '*', at);
			numeric = right.numeric;
		}
	}
	function sum(depth) {
		let left = product(depth);
		while (peek() === '+' || peek() === '-') {
			const position = i;
			const op = s[i++];
			left = combine(left, product(depth), op, position);
		}
		return left;
	}
	const left = sum(0);
	if (peek() !== '=') problem(peek() === '' ? 'equal' : 'operator');
	const equals = i++;
	if (peek() === '=') problem('equal');
	const right = sum(0);
	if (peek() !== '') problem(peek() === '=' ? 'equal' : 'operator');
	const [a, b, c] = left.terms.map((n, k) => n - right.terms[k]);
	if (a < -1000n || a > 1000n || b < -1000n || b > 1000n) problem('coefficient', equals);
	if (-c < -2147483648n || -c > 2147483647n) problem('target', equals);
	return { left, right, a: Number(a), b: Number(b), target: Number(-c) };
}

function ratio(n, d) {
	const sign = d < 0 ? -1 : 1;
	let a = Math.abs(n),
		b = Math.abs(d);
	while (b) [a, b] = [b, a % b];
	return { numerator: (sign * n) / a || 0, denominator: (sign * d) / a };
}

export function balance(solve, equation, first = -1000, last = 1000) {
	let parsed, low, high;
	try {
		parsed = readEquation(equation);
		low = endpoint(first, 'low');
		high = endpoint(last, 'high');
		if (low > high) throw new InputProblem('order', 0, 'high');
	} catch (error) {
		if (!(error instanceof InputProblem)) throw error;
		return { result: { ok: false, error: error.detail } };
	}
	const { left, right, a, b, target } = parsed;
	const request = { op: 'roots', a, b, c: 0, target, low, high };
	const response = solve(JSON.stringify(request));
	const mismatch = () => {
		throw new Error('The original equation and the calculation disagree');
	};
	const inspect = (value) => {
		if (!Number.isInteger(value) || value < low || value > high)
			throw new RangeError('outside the checked interval');
		const x = BigInt(value);
		const l = left.value(x),
			r = right.value(x);
		if (l - r !== (BigInt(a) * x + BigInt(b)) * x - BigInt(target)) mismatch();
		return { x: value, left: l.toString(), right: r.toString(), equal: l === r };
	};
	const hits = [];
	for (let k = low; k <= high; k++) if (inspect(k).equal) hits.push(k);
	const all = a === 0 && b === 0 && target === 0;
	const expected = all ? [low, high] : hits;
	const values = all ? response?.interval : response?.values;
	if (
		response?.ok !== true ||
		response.op !== 'roots' ||
		response.count !== hits.length ||
		response.status !== (all ? 'all' : ['none', 'one', 'two'][hits.length]) ||
		!Array.isArray(values) ||
		values.length !== expected.length ||
		expected.some((x, i) => x !== values[i])
	)
		mismatch();
	const result = {
		ok: true,
		request,
		expanded: { left: left.terms.map(Number), right: right.terms.map(Number) },
		checked: high - low + 1,
		status: response.status,
		count: response.count,
		...(all ? { interval: values } : { values }),
		witnesses: [...new Set(values)].map(inspect),
	};
	if (a === 0 && b !== 0) result.linear = ratio(target, b);
	return { result, inspect };
}
