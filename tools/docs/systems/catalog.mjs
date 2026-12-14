const coordinate = { type: 'integer', minimum: -2147352578, maximum: 2147352578 };
const shape = (properties) => ({
	type: 'object',
	properties,
	required: Object.keys(properties),
	additionalProperties: false,
});
const fraction = shape({ n: coordinate, d: { ...coordinate, minimum: 1 } });

export function describe(schema) {
	const { op, ...fields } = schema.properties;
	if (
		op.const !== 'system' ||
		Object.keys(fields).join('') !== 'abcdef' ||
		Object.values(fields).some(
			(f) => f.type !== 'integer' || f.minimum !== -32767 || f.maximum !== 32767,
		)
	)
		throw Error('Unexpected schema');
	const variant = (status, extra = {}) =>
		shape({ ok: { const: true }, op, status: { const: status }, ...extra });
	const constraint = shape({ a: fields.a, b: fields.b, c: fields.c });
	return [
		{
			name: 'zryna_system',
			description:
				'Solve a*x + b*y = c and d*x + e*y = f for rational x and y. For status one, read each exact fraction as n/d. For line, every point on constraint.a*x + constraint.b*y = constraint.c works. For all, every pair works. For none, no pair works.',
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
			inputSchema: shape(fields),
			outputSchema: {
				type: 'object',
				oneOf: [
					variant('one', { x: fraction, y: fraction }),
					variant('line', { constraint }),
					variant('all'),
					variant('none'),
				],
			},
		},
	];
}
