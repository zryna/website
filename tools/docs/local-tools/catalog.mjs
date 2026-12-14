const number = { type: 'integer', minimum: -2147483648, maximum: 2147483647 };
const bool = { type: 'boolean' };
const pair = { type: 'array', items: number, minItems: 2, maxItems: 2 };
const object = (properties, required = Object.keys(properties)) => ({
	type: 'object',
	properties,
	required,
	additionalProperties: false,
});
const ratio = object({ n: number, d: { ...number, minimum: 1 } });

const descriptions = {
	linear:
		'Solve a*x + b = c over mathematical integers. Status one gives value. Other statuses are none, all or outside the signed range. Optional x checks a guess without wrapping.',
	addend:
		'Find the missing addend for known + x = total under signed 32-bit wrapping. The answer is in values[0]. Inspect wrapped. For an exact answer use zryna_linear with a=1.',
	evaluate: 'Return the integer value of a*x*x + b*x + c at x.',
	roots:
		'Return every integer x with a*x*x + b*x + c = target in the inclusive range low through high. Use low <= high. All solutions may be represented by an interval.',
	position:
		'Return position in half-centimetres after the given whole seconds, starting at zero with constant acceleration. Divide value by two for centimetres.',
	velocity:
		'Find initial velocities in cm/s that reach targetHalfCm after the given seconds with constant acceleration from the origin. An interval includes both endpoints.',
	time: 'Find all whole seconds from 0 through 60 at which the model reaches targetHalfCm, starting at zero with constant acceleration. An interval includes both endpoints.',
	fit: 'Fit initial velocity and constant acceleration from two observations, starting at the origin. Status one gives exact fractions {n,d} for velocity, acceleration and position at the requested time. Other statuses are none or many.',
};

const labels = {
	a: 'Coefficient a',
	b: 'Coefficient b',
	c: 'Constant or right-hand side c',
	known: 'Known signed addend',
	total: 'Target signed total',
	x: 'Integer input',
	target: 'Target polynomial value',
	low: 'Lowest input, inclusive',
	high: 'Highest input, inclusive',
	initial: 'Initial velocity in cm/s',
	acceleration: 'Acceleration in cm/s²',
	seconds: 'Elapsed whole seconds',
	targetHalfCm: 'Target position in half-centimetres',
	t1: 'First time in seconds',
	h1: 'First position in half-centimetres',
	t2: 'Second time in seconds',
	h2: 'Second position in half-centimetres',
	at: 'Prediction time in seconds',
};

function outputSchema(op) {
	const base = { ok: { const: true }, op: { const: op } };
	function variant(status, fields = {}, optional = {}) {
		const fixed = { ...base, status: { const: status }, ...fields };
		return object({ ...fixed, ...optional }, Object.keys(fixed));
	}
	function variants(...oneOf) {
		return { type: 'object', oneOf };
	}
	switch (op) {
		case 'linear':
			return variants(
				...['none', 'one', 'all', 'outside'].map((s) =>
					variant(s, s === 'one' ? { value: number } : {}, { matches: bool }),
				),
			);
		case 'position':
		case 'evaluate':
			return variant('value', { value: number });
		case 'addend':
			return variant('one', {
				count: { const: 1 },
				values: { type: 'array', items: number, minItems: 1, maxItems: 1 },
				wrapped: bool,
			});
		case 'fit':
			return variants(
				variant('none'),
				variant('many'),
				variant('one', {
					velocityCmPerSecond: ratio,
					accelerationCmPerSecond2: ratio,
					at: { type: 'integer', minimum: 0, maximum: 20 },
					positionCm: ratio,
				}),
			);
		default:
			return variants(
				...['none', 'one', 'two'].map((s, n) =>
					variant(s, { count: { const: n }, values: { ...pair, minItems: n, maxItems: n } }),
				),
				variant('all', { count: { type: 'integer', minimum: 1, maximum: 2001 }, interval: pair }),
			);
	}
}

export function describe(schema) {
	const tools = new Map();
	for (const item of schema.oneOf) {
		const {
			op: { const: op },
			...inputs
		} = item.properties;
		if (!Object.hasOwn(descriptions, op) || tools.has(op)) throw Error('Unexpected operation');
		const fields = {};
		for (const [key, field] of Object.entries(inputs)) {
			const type = field.$ref ? schema.definitions[field.$ref.split('/').at(-1)] : field;
			if (
				!Object.hasOwn(labels, key) ||
				type?.type !== 'integer' ||
				!Number.isInteger(type.minimum) ||
				!Number.isInteger(type.maximum)
			)
				throw Error('Unexpected field');
			const description = op === 'linear' && key === 'x' ? 'Optional guess to verify' : labels[key];
			fields[key] = { type: 'integer', minimum: type.minimum, maximum: type.maximum, description };
		}
		tools.set(op, {
			name: 'zryna_' + op,
			description: descriptions[op],
			inputSchema: object(
				fields,
				item.required.filter((k) => k !== 'op'),
			),
			outputSchema: outputSchema(op),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		});
	}
	if (tools.size !== Object.keys(descriptions).length) throw Error('Incomplete operation list');
	return [...tools.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
}
