import { createSolver, operations } from './solver.js';

const get = (id) => document.getElementById('eq-' + id);
export const presets = {
	pair: { op: 'roots', a: 1, b: -5, c: 6, target: 0, low: 0, high: 5 },
	double: { op: 'roots', a: 1, b: -4, c: 4, target: 0, low: 0, high: 5 },
	miss: { op: 'roots', a: 1, b: 0, c: 0, target: 2, low: -3, high: 3 },
	constant: { op: 'roots', a: 0, b: 0, c: 7, target: 7, low: -3, high: 3 },
	cart: { op: 'time', initial: -4, acceleration: 2, targetHalfCm: -6 },
};

const fields = {
	a: 'a',
	b: 'b',
	c: 'c',
	target: 'Target',
	low: 'First x',
	high: 'Last x',
	initial: 'Initial velocity',
	acceleration: 'Acceleration',
	targetHalfCm: 'Target',
};

function formula(q) {
	const time = q.op === 'time';
	const variable = time ? 't' : 'x';
	let left = '';
	const terms = time ? [q.acceleration, 2 * q.initial, 0] : [q.a, q.b, q.c];
	for (const [i, k] of terms.entries()) {
		if (!k) continue;
		const unit = [variable + '²', variable, ''][i];
		const sign = k < 0 ? (left ? ' − ' : '−') : left ? ' + ' : '';
		left += sign + (unit && Math.abs(k) === 1 ? '' : Math.abs(k)) + unit;
	}
	return (left || '0') + ' = ' + (time ? q.targetHalfCm : q.target);
}

const targetText = (time, target) => (time ? target / 2 + ' cm' : String(target));

export function describe(q, r) {
	const time = q.op === 'time';
	const [low, high, target] = time ? [0, 60, q.targetHalfCm] : [q.low, q.high, q.target];
	const size = high - low + 1;
	const range = low + ' to ' + high + (time ? ' s' : '');
	const match = time ? 'Position' : 'Value';
	const expected = targetText(time, target);
	let headline;
	let detail;
	if (r.status === 'none') {
		headline = time ? 'No whole second matches' : 'No integer matches';
		detail = 'Checked every ' + (time ? 'second' : 'integer') + ' from ' + range + '.';
	} else if (r.status === 'all') {
		headline =
			size === 1 ? 'x = ' + low : 'All ' + size + (time ? ' seconds' : ' integers') + ' match';
		detail = match + ' stays at ' + expected + ' from ' + range + '.';
	} else {
		headline = time
			? 't = ' + r.values.map((v) => v + ' s').join(' or ')
			: 'x = ' + r.values.join(' or ');
		detail =
			'Checked ' +
			size +
			(time ? ' whole seconds' : size === 1 ? ' integer' : ' integers') +
			'. ' +
			(r.count === 2 ? 'Both give ' : 'The match gives ') +
			expected +
			'.';
	}
	return { formula: formula(q), headline, detail };
}

// The plot is a window into the full search. The table retains every visible integer.
export function plotData(solve, q, r, start) {
	const time = q.op === 'time';
	const [low, high, target] = time ? [0, 60, q.targetHalfCm] : [q.low, q.high, q.target];
	const count = Math.min(7, high - low + 1);
	const first = Math.max(low, Math.min(high - count + 1, start ?? (r.values?.[0] ?? low) - 3));
	const points = Array.from({ length: count }, (_, i) => {
		const x = first + i;
		const request = time
			? { op: 'position', initial: q.initial, acceleration: q.acceleration, seconds: x }
			: { op: 'evaluate', a: q.a, b: q.b, c: q.c, x };
		const answer = solve(JSON.stringify(request));
		if (!answer.ok) throw new Error('Unavailable sample');
		return { x, y: answer.value, hit: answer.value === target };
	});
	const outside = r.values?.find((x) => x < first || x >= first + count);
	return { points, low, high, target, time, outside };
}

function shape(name, attributes, text) {
	const el = document.createElementNS('http://www.w3.org/2000/svg', name);
	for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, String(value));
	if (text !== undefined) el.textContent = text;
	return el;
}

function draw({ points, low, high, target, time, outside }) {
	const plot = get('plot');
	const rows = get('rows');
	const step = 400 / Math.max(1, points.length - 1);
	const values = points.map((p) => p.y);
	const min = Math.min(...values, target);
	const max = Math.max(...values, target);
	const y = (value) => (min === max ? 73 : 126 - (104 * (value - min)) / (max - min));
	plot.replaceChildren(
		shape('line', { x1: 12, x2: 468, y1: y(target), y2: y(target), class: 'eq-target' }),
	);
	rows.replaceChildren();
	get('x-label').textContent = time ? 'Seconds' : 'x';
	get('y-label').textContent = time ? 'Position (½ cm)' : 'Value';
	for (const [i, p] of points.entries()) {
		const x = points.length === 1 ? 240 : 40 + i * step;
		plot.append(
			shape('line', { x1: x, x2: x, y1: y(p.y), y2: 139, class: 'eq-stem' }),
			shape('circle', {
				cx: x,
				cy: y(p.y),
				r: p.hit ? 10 : 5,
				class: p.hit ? 'eq-hit' : 'eq-sample',
			}),
			shape('text', { x, y: 168, 'text-anchor': 'middle' }, String(p.x)),
		);
		const row = document.createElement('tr');
		for (const value of [p.x, p.y, p.hit ? 'Yes' : 'No']) {
			const cell = document.createElement('td');
			cell.textContent = String(value);
			row.append(cell);
		}
		rows.append(row);
	}
	const part = points.length < high - low + 1;
	const span = points[0].x + ' to ' + points.at(-1).x;
	get('caption').textContent =
		(time ? 'Seconds ' : 'Inputs ') +
		span +
		(part ? ' (sample of ' + low + ' to ' + high + ')' : '') +
		'. The dashed line marks ' +
		targetText(time, target) +
		'. Rings mark exact matches.';
	get('window').hidden = !part;
	if (part) {
		const offset = get('offset');
		offset.min = String(low);
		offset.max = String(high - points.length + 1);
		offset.value = String(points[0].x);
		offset.setAttribute('aria-valuetext', span + (time ? ' seconds' : ''));
		const other = get('other');
		other.hidden = outside === undefined;
		if (!other.hidden)
			other.textContent = time ? 'Show t = ' + outside + ' s' : 'Show x = ' + outside;
	}
}

function showError(message) {
	get('results').hidden = true;
	get('request').value = '';
	get('result').value = '';
	get('formula').textContent = 'Check the inputs';
	get('solutions').textContent = message;
	get('proof').textContent = '';
}

function readInputs(op) {
	const request = { op };
	let error;
	for (const [key, [min, max]] of Object.entries(operations[op])) {
		const field = get(key);
		const raw = field.value;
		const valid =
			raw.length <= 11 &&
			/^(?:0|-?[1-9][0-9]*)$/.test(raw) &&
			Number(raw) >= min &&
			Number(raw) <= max;
		field.setAttribute('aria-invalid', String(!valid));
		if (!valid) error ??= fields[key] + ' needs a whole number from ' + min + ' to ' + max + '.';
		else request[key] = Number(raw);
	}
	if (!error && op === 'roots' && request.low > request.high) {
		get('high').setAttribute('aria-invalid', 'true');
		error = 'Last x must be at least First x.';
	}
	return { request, error };
}

function unavailable() {
	get('controls').disabled = true;
	get('load').hidden = false;
	get('load').textContent = 'The programs could not be verified. Use the worked examples below.';
	showError('Calculation unavailable');
	get('formula').textContent = '';
}

async function start() {
	const solve = await createSolver(async (file) => {
		const directory = file.startsWith('motion-') ? 'motion' : 'equations';
		const response = await fetch('/labs/' + directory + '/' + file, {
			credentials: 'omit',
			redirect: 'error',
		});
		if (!response.ok) throw new Error('Missing program');
		return response.arrayBuffer();
	});
	let op;
	const buttons = get('controls').querySelectorAll('[data-preset]');
	let sample;
	function display(request, result, start) {
		const data = plotData(solve, request, result, start);
		draw(data);
		sample = { request, result, outside: data.outside };
	}
	function slide(first) {
		if (!sample) return;
		try {
			display(sample.request, sample.result, first);
		} catch {
			unavailable();
		}
	}
	get('offset').addEventListener('input', (e) => slide(e.target.valueAsNumber));
	get('other').addEventListener('click', () => {
		if (sample?.outside === undefined) return;
		slide(sample.outside - 3);
		if (get('other').hidden) get('offset').focus();
	});
	function refresh() {
		try {
			sample = undefined;
			get('copy-status').textContent = '';
			const { request, error } = readInputs(op);
			for (const button of buttons) {
				const preset = presets[button.dataset.preset];
				const selected =
					!error && Object.entries(preset).every(([key, value]) => request[key] === value);
				button.setAttribute('aria-pressed', String(selected));
			}
			if (error) return showError(error);
			const line = JSON.stringify(request);
			const result = solve(line);
			if (!result.ok) throw new Error('Invalid request');
			const description = describe(request, result);
			get('formula').textContent = description.formula;
			get('solutions').textContent = description.headline;
			get('proof').textContent = description.detail;
			get('request').value = line;
			get('result').value = JSON.stringify(result);
			display(request, result);
			get('results').hidden = false;
		} catch {
			unavailable();
		}
	}
	function select(preset) {
		const { op: next, ...entries } = preset;
		op = next;
		get('roots-fields').hidden = op !== 'roots';
		get('time-fields').hidden = op !== 'time';
		get('hint').textContent =
			op === 'time'
				? 'Start between −100 and 100 cm/s. Acceleration from −10 to 10 cm/s². Check 0 to 60 seconds.'
				: 'Use whole numbers from −1,000 to 1,000. The target can be any signed 32-bit integer.';
		for (const [key, value] of Object.entries(entries)) get(key).value = String(value);
		refresh();
	}
	for (const button of buttons)
		button.addEventListener('click', () => select(presets[button.dataset.preset]));
	for (const field of get('controls').querySelectorAll('input[type="text"]'))
		field.addEventListener('input', refresh);
	for (const button of get('controls').querySelectorAll('[data-copy]')) {
		button.addEventListener('click', async () => {
			const key = button.dataset.copy;
			const field = get(key);
			const value = field.value;
			if (!value) return;
			try {
				await navigator.clipboard.writeText(value);
				if (field.value === value) get('copy-status').textContent = 'Copied ' + key + '.';
			} catch {
				if (field.value !== value) return;
				field.focus();
				field.select();
				get('copy-status').textContent =
					'Selected the ' + key + '. Copy it with your device controls.';
			}
		});
	}
	get('load').hidden = true;
	get('controls').disabled = false;
	select(presets.pair);
}

if (typeof document !== 'undefined' && get('lab')) start().catch(unavailable);
