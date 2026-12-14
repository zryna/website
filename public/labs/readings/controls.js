const examples = [
	['Fractions', 'भिन्न', 1, 1.5, 2, 3.5, 3],
	['Integers', 'पूर्णांक', 2, 6, 4, 16, 5],
	['Turn around', 'दिशा बदलें', 1, -3, 3, -3, 2],
	['Same time', 'एक ही समय', 1, 1.5, 1, 3.5, 3],
	['Zero time', 'शून्य समय', 0, 0, 2, 3.5, 3],
];

const display = ({ n, d }) => (d === 1 ? String(n) : n + '/' + d);
const unit = (text) => text.replace('-', '−');
const numberText = (value) => unit(display(value));
const point = ({ n, d }) => n / d;

// Only convert to a number once the decimal spelling is known to be exact.
export function parseMeasurement(text, isPosition) {
	const value = text
		.trim()
		.replace('−', '-')
		.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 2406);
	const valid = isPosition ? /^-?[0-9]{1,4}(?:\.[05])?$/ : /^[0-9]{1,2}$/;
	if (!valid.test(value)) return null;
	const n = Number(value);
	if (isPosition) return Math.abs(n) <= 1500 ? 2 * n : null;
	return n <= 20 ? n : null;
}

function element(tag, parent, text, className) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text !== undefined) node.textContent = text;
	parent.append(node);
	return node;
}

function trace(container, values, { t1, t2, at }, description) {
	const end = Math.max(4, t1, t2, at);
	const visible = values.slice(0, end + 1);
	const numbers = visible.map(point);
	const low = Math.min(...numbers);
	const high = Math.max(...numbers);
	const x = (t) => 83 + (337 * t) / end;
	const y = (v) => (high === low ? 89 : 156 - ((v - low) * 134) / (high - low));
	const svg = (tag, attrs, parent) => {
		const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
		for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
		parent.append(node);
		return node;
	};
	const content = document.createDocumentFragment();
	const plot = svg(
		'svg',
		{ viewBox: '0 0 440 196', role: 'img', 'aria-label': description },
		content,
	);
	for (const v of new Set([high, 0, low])) {
		const isZero = v === 0;
		svg('line', { x1: 83, x2: 420, y1: y(v), y2: y(v), class: isZero ? 'axis' : 'guide' }, plot);
		if (!isZero && Math.abs(y(v) - y(0)) < 24) continue;
		const label = svg('text', { x: 73, y: y(v) + 5, 'text-anchor': 'end' }, plot);
		label.textContent = unit(String(Number(v.toPrecision(5))));
		if (label.textContent.length > 5) {
			label.setAttribute('textLength', '68');
			label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
		}
	}
	const step = Math.ceil(end / 6);
	for (let t = 0; t <= end; t++) {
		if (t === end || (t % step === 0 && end - t >= Math.ceil(step / 2))) {
			svg('text', { x: x(t), y: 184, 'text-anchor': 'middle' }, plot).textContent = t + 's';
		}
	}
	svg('line', { x1: x(at), x2: x(at), y1: 12, y2: 164, class: 'marker' }, plot);
	svg('polyline', { points: numbers.map((v, t) => x(t) + ',' + y(v)).join(' ') }, plot);
	for (const [t, v] of numbers.entries()) {
		const px = x(t),
			py = y(v);
		if (t === t1 || t === t2) {
			svg('rect', { x: px - 5, y: py - 5, width: 10, height: 10, rx: 1 }, plot);
		} else {
			svg('circle', { cx: px, cy: py, r: 3.2 }, plot);
		}
		if (t === at) svg('circle', { cx: px, cy: py, r: 9, class: 'current' }, plot);
	}
	container.replaceChildren(content);
}

export function mountReadings(root, solve, language) {
	const localized = [];
	let hi = language === 'hi';
	const words = (en, hindi) => (hi ? hindi : en);
	const write = (node, en, hindi) => {
		const update = () => {
			node.textContent = words(en, hindi);
		};
		localized.push(update);
		update();
		return node;
	};
	const top = element('div', root, undefined, 'r-top');
	write(element('strong', top), 'Two readings', 'दो माप');
	const toggle = element('button', top);
	toggle.type = 'button';
	const form = element('div', root, undefined, 'r-fields');
	const choose = element('label', form);
	write(element('span', choose), 'Try an example', 'उदाहरण चुनें');
	const preset = element('select', choose);
	for (const [i, [en, hindi]] of examples.entries())
		write(element('option', preset), en, hindi).value = i;
	const custom = write(element('option', preset), 'Your readings', 'आपके माप');
	custom.value = 'custom';
	custom.disabled = true;
	const fields = [];
	for (const letter of ['A', 'B']) {
		const pair = element('fieldset', form);
		write(element('legend', pair), 'Reading ' + letter, 'माप ' + letter);
		for (const position of [false, true]) {
			const label = element('label', pair);
			const name = element('span', label);
			if (position) write(name, 'Position (cm)', 'स्थिति (cm)');
			else write(name, 'Time (s)', 'समय (s)');
			const input = element('input', label);
			input.type = 'text';
			input.inputMode = position ? 'text' : 'numeric';
			input.autocomplete = 'off';
			input.maxLength = 24;
			input.setAttribute('aria-describedby', 'readings-bounds');
			input.addEventListener('input', () => {
				preset.value = 'custom';
				update();
			});
			fields.push(input);
		}
	}
	const hint = write(
		element('div', root, undefined, 'r-hint'),
		'Whole seconds from 0 to 20. Positions from −1500 to 1500 cm in steps of 0.5.',
		'समय 0 से 20 तक पूरे सेकंड में दें। स्थिति −1500 से 1500 cm तक रखें। आधा cm भी लिख सकते हैं।',
	);
	hint.id = 'readings-bounds';
	const status = element('div', root, undefined, 'r-status');
	status.setAttribute('role', 'status');
	status.setAttribute('aria-atomic', 'true');
	const analysis = element('div', root, undefined, 'r-answer');
	const results = element('div', analysis, undefined, 'r-results');
	const metric = (en, hindi, u) => {
		const cell = element('div', results);
		const name = write(element('span', cell), en, hindi);
		const value = element('strong', cell);
		element('small', cell, u);
		return { name, value };
	};
	const velocity = metric('Initial velocity', 'शुरुआती वेग', 'cm/s');
	const acceleration = metric('Acceleration', 'त्वरण', 'cm/s²');
	const position = metric('Position', 'स्थिति', 'cm');
	const slider = element('label', analysis, undefined, 'r-seconds');
	const when = element('span', slider);
	const at = element('input', slider);
	at.type = 'range';
	at.min = '0';
	at.max = '20';
	at.step = '1';
	at.addEventListener('input', update);
	write(
		element('div', analysis, undefined, 'r-hint'),
		'Position (cm) by second',
		'हर सेकंड पर स्थिति (cm)',
	);
	const plot = element('div', analysis, undefined, 'r-plot');
	write(
		element('div', analysis, undefined, 'r-key'),
		'■ Measured   ◎ Selected time   • One-second steps',
		'■ माप   ◎ चुना हुआ समय   • हर सेकंड की स्थिति',
	);
	const checks = element('div', analysis, undefined, 'r-checks');
	const tableBox = element('details', analysis);
	write(element('summary', tableBox), 'All 21 exact positions', 'सभी 21 सटीक स्थितियाँ');
	const table = element('table', tableBox);
	const header = element('tr', element('thead', table));
	write(element('th', header), 'Time (s)', 'समय (s)').scope = 'col';
	write(element('th', header), 'Position (cm)', 'स्थिति (cm)').scope = 'col';
	const rows = element('tbody', table);
	const exchange = element('details', root);
	write(element('summary', exchange), 'Request and result (JSON)', 'सवाल और उत्तर (JSON)');
	const data = element('pre', exchange);

	function update() {
		const entries = fields.map((input, i) => {
			const n = parseMeasurement(input.value, i % 2 === 1);
			input.setAttribute('aria-invalid', String(n === null));
			return n;
		});
		const [t1, h1, t2, h2] = entries;
		const first = entries.indexOf(null);
		analysis.hidden = true;
		exchange.hidden = true;
		data.textContent = '';
		for (const output of [velocity.value, acceleration.value, position.value, plot, checks, rows])
			output.replaceChildren();
		if (first !== -1) {
			const letter = first < 2 ? 'A' : 'B';
			status.textContent =
				first % 2 === 1
					? words(
							'Check position ' + letter + '. Use whole or half centimetres, for example −3.5.',
							'माप ' + letter + ' की स्थिति पूरे या आधे cm में लिखें, जैसे −3.5।',
						)
					: words(
							'Check time ' + letter + '. Enter a whole number from 0 to 20.',
							'माप ' + letter + ' के समय में 0 से 20 तक की पूर्ण संख्या दें।',
						);
			return;
		}
		const request = { op: 'fit', t1, h1, t2, h2, at: Number(at.value) };
		try {
			const line = JSON.stringify(request);
			const answer = solve(line);
			if (!answer.ok) throw new Error('Input rejected');
			data.textContent = line + '\n' + JSON.stringify(answer);
			exchange.hidden = false;
			if (answer.status === 'none') {
				status.textContent =
					(!t1 && h1) || (!t2 && h2)
						? words(
								'No solution. Position must be 0 cm at time 0.',
								'कोई हल नहीं। समय 0 पर स्थिति 0 cm होनी चाहिए।',
							)
						: words(
								'No solution. The cart cannot have two positions at the same time.',
								'कोई हल नहीं। एक समय पर गाड़ी की दो अलग स्थितियाँ नहीं हो सकतीं।',
							);
				return;
			}
			if (answer.status === 'many') {
				status.textContent = words(
					'Many solutions. Measure at two different times after 0 s.',
					'कई हल हैं। शून्य के बाद दो अलग समय पर माप लें।',
				);
				return;
			}
			const values = Array.from(
				{ length: 21 },
				(_, second) => solve(JSON.stringify({ ...request, at: second })).positionCm,
			);
			velocity.value.textContent = numberText(answer.velocityCmPerSecond);
			acceleration.value.textContent = numberText(answer.accelerationCmPerSecond2);
			const time = at.value + ' s';
			position.name.textContent = words('At ' + time, time + ' पर स्थिति');
			position.value.textContent = numberText(answer.positionCm);
			when.textContent = words('Predict at ' + time, time + ' पर स्थिति देखें');
			at.setAttribute('aria-valuetext', time + ', ' + position.value.textContent + ' cm');
			const summary = words(
				'One solution. Both readings match.',
				'एक हल है। दोनों माप सही मिलते हैं।',
			);
			if (status.textContent !== summary) status.textContent = summary;
			const description =
				words('Position in cm at whole seconds. ', 'हर सेकंड पर स्थिति cm में। ') +
				time +
				' → ' +
				position.value.textContent +
				' cm';
			trace(plot, values, request, description);
			for (const [letter, t, h] of [
				['A', t1, h1],
				['B', t2, h2],
			]) {
				element(
					'div',
					checks,
					letter +
						' · ' +
						t +
						' s → ' +
						numberText(values[t]) +
						' cm = ' +
						unit(String(h / 2)) +
						' cm',
				);
			}
			for (const [t, v] of values.entries()) {
				const row = element('tr', rows);
				if (t === request.at) row.setAttribute('aria-current', 'true');
				element('th', row, t).scope = 'row';
				element('td', row, numberText(v));
			}
			analysis.hidden = false;
		} catch {
			data.textContent = '';
			exchange.hidden = true;
			status.textContent = words(
				'Could not verify this result. Reload the lesson and try again.',
				'उत्तर की जाँच पूरी नहीं हुई। पाठ दोबारा खोलें।',
			);
		}
	}
	function selectExample() {
		const values = examples[Number(preset.value)].slice(2);
		fields.forEach((input, i) => {
			input.value = values[i];
		});
		at.value = values[4];
		update();
	}
	function localize() {
		root.lang = hi ? 'hi' : 'en';
		toggle.lang = hi ? 'en' : 'hi';
		toggle.textContent = words('हिंदी', 'English');
		localized.forEach((refresh) => refresh());
	}
	toggle.addEventListener('click', () => {
		hi = !hi;
		localize();
		update();
	});
	preset.addEventListener('change', selectExample);
	localize();
	selectExample();
}
