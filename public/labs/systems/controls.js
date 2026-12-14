const systems = [
	['Notebooks and pens', 'कॉपी और पेन', 2, 1, 50, 1, 2, 40],
	['A moving cart', 'चलती गाड़ी', 2, 1, 3, 4, 4, 7],
	['Fractions', 'भिन्न', 2, 1, 1, 1, -1, 0],
	['Parallel lines', 'समानांतर रेखाएँ', 1, 1, 4, 2, 2, 10],
	['One repeated line', 'एक ही रेखा', 1, 1, 4, 2, 2, 8],
	['Every pair', 'हर जोड़ी', 0, 0, 0, 0, 0, 0],
	['An impossible row', 'असंभव समीकरण', 0, 0, 1, 1, 0, 3],
	['At the limit', 'सीमा पर', 32767, 32767, -32767, 32767, -32767, 32767],
];
const variables = ['a', 'b', 'c', 'd', 'e', 'f'];
const displayPart = ({ n, d }) => (d === 1 ? String(n) : n + '/' + d);
const groupNumber = (s) => (String(s).startsWith('-') ? '(' + s + ')' : String(s));
function readNumber(text) {
	const token = text
		.trim()
		.replaceAll('−', '-')
		.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
	if (!/^-?[0-9]{1,5}$/.test(token)) return null;
	const n = Number(token);
	return Math.abs(n) <= 32767 && !Object.is(n, -0) ? n : null;
}

export function mountSystems(root, solve, draw, lang) {
	let hi = lang === 'hi';
	root.className = 'systems-ui';
	const tr = (en, hindi) => (hi ? hindi : en);
	function add(parent, tag, style = '', text = '') {
		const node = document.createElement(tag);
		if (style) node.className = style;
		if (text) node.textContent = text;
		parent.append(node);
		return node;
	}
	const header = add(root, 'div', 'sy-header');
	const heading = add(header, 'strong');
	const toggle = add(header, 'button', 'sy-toggle');
	toggle.type = 'button';
	const toolbar = add(root, 'div', 'sy-toolbar');
	const label = add(toolbar, 'label', 'sy-select');
	const intro = add(label, 'span');
	const preset = add(label, 'select');
	const options = systems.map((_, i) => {
		const opt = add(preset, 'option');
		opt.value = String(i);
		return opt;
	});
	const custom = add(preset, 'option');
	custom.value = 'edit';
	custom.disabled = true;
	const reset = add(toolbar, 'button', 'sy-reset');
	reset.type = 'button';
	const grid = add(root, 'div', 'sy-inputs');
	const fields = [],
		tags = [];
	for (let i = 0; i < 2; i++) {
		const row = add(grid, 'div', 'sy-row');
		row.setAttribute('role', 'group');
		tags.push(row);
		for (let j = 0; j < 3; j++) {
			const name = variables[i * 3 + j];
			const box = add(row, 'label', 'sy-number');
			add(box, 'span', '', name);
			const input = add(box, 'input');
			input.type = 'text';
			input.maxLength = 18;
			input.spellcheck = false;
			input.autocomplete = 'off';
			input.name = name;
			input.setAttribute('aria-describedby', 'systems-range');
			input.addEventListener('input', () => {
				preset.value = 'edit';
				update();
			});
			fields.push(input);
			if (j < 2) add(row, 'span', 'sy-operation', j ? 'y =' : 'x +');
		}
	}
	const limits = add(root, 'p', 'sy-hint');
	limits.id = 'systems-range';
	const result = add(root, 'div', 'sy-result');
	result.setAttribute('role', 'status');
	result.setAttribute('aria-atomic', 'true');
	const lower = add(root, 'div', 'sy-lower');
	const graph = add(lower, 'div', 'sy-graph');
	const explanation = add(lower, 'div', 'sy-detail');
	const example = add(root, 'details', 'sy-json');
	const summary = add(example, 'summary');
	const requestLabel = add(example, 'strong');
	const request = add(example, 'pre');
	const replyLabel = add(example, 'strong');
	const reply = add(example, 'pre');
	let current = 0;
	function explain(values, answer) {
		const [a, b, c, d, e, f] = values;
		const { status } = answer;
		const titles = {
			one: tr('One pair', 'एक जोड़ी'),
			none: tr('No solution', 'कोई हल नहीं'),
			line: tr('One line of solutions', 'एक रेखा पर अनगिनत हल'),
			all: tr('Every pair works', 'हर जोड़ी सही है'),
		};
		const title = titles[status];
		const block = add(result, 'div');
		add(block, 'span', 'sy-label', title);
		const describe = (text) => add(block, 'strong', 'sy-value', text);
		const step = (t) => add(explanation, 'div', 'sy-step', t);
		let chart = title;
		if (status === 'one') {
			const x = displayPart(answer.x),
				y = displayPart(answer.y);
			describe('x = ' + x + '   ·   y = ' + y);
			chart += ' · x = ' + x + ', y = ' + y;
			add(explanation, 'strong', '', tr('Eliminate one variable', 'एक चर हटाएँ'));
			const det = a * e - b * d;
			step(det + 'x = ' + (c * e - b * f));
			step(det + 'y = ' + (a * f - c * d));
			add(explanation, 'strong', '', tr('Check both rows', 'दोनों की जाँच'));
			for (const [u, v, w] of [
				[a, b, c],
				[d, e, f],
			]) {
				step(
					u + ' × ' + groupNumber(x) + ' + ' + groupNumber(v) + ' × ' + groupNumber(y) + ' = ' + w,
				);
			}
		} else if (status === 'line') {
			const { a: u, b: v, c: w } = answer.constraint;
			describe(u + 'x + ' + groupNumber(v) + 'y = ' + w);
			step(
				tr(
					'Both rows together give just one constraint. Pick a point on this line. It satisfies both rows.',
					'दोनों समीकरण मिलकर एक ही शर्त बताते हैं। इस रेखा के हर बिंदु से दोनों सही होते हैं।',
				),
			);
		} else if (status === 'none') {
			const bad = (!a && !b && c) || (!d && !e && f);
			if (bad) {
				describe('0 = ' + bad);
				step(
					tr(
						'A constant row is impossible. Changing x or y cannot fix it.',
						'इसमें x और y दोनों के गुणांक शून्य हैं। कोई भी जोड़ी इसे सही नहीं कर सकती।',
					),
				);
			} else {
				describe(tr('Parallel lines', 'समानांतर रेखाएँ'));
				const gap = c * e - b * f || a * f - c * d;
				step(
					tr(
						'Eliminating the variables gives a contradiction.',
						'दोनों चर हटाने पर विरोध मिलता है।',
					),
				);
				step('0 = ' + gap);
			}
		} else {
			describe('0 = 0');
			step(
				tr(
					'Both rows reduce to 0 = 0. Neither limits x or y.',
					'दोनों पंक्तियों में 0 = 0 है। x और y कुछ भी हो सकते हैं।',
				),
			);
		}
		const axes = (a || b) && (d || e);
		graph.hidden = !axes;
		if (axes) {
			const units = draw(graph, values, answer, chart);
			const caption = add(graph, 'div', 'sy-legend');
			add(caption, 'span', '', tr('1 · solid', '1 · ठोस'));
			add(caption, 'span', '', tr('2 · dashed', '2 · खंडित'));
			add(
				graph,
				'p',
				'sy-hint',
				tr('Grid step ', 'खाने का अंतर ') +
					Number(units.toPrecision(2)) +
					tr('. Use the exact values above.', '. सटीक मान ऊपर दिए हैं।'),
			);
		}
	}
	function update() {
		result.replaceChildren();
		graph.replaceChildren();
		explanation.replaceChildren();
		example.hidden = true;
		lower.hidden = true;
		request.textContent = reply.textContent = '';
		const values = fields.map((field) => readNumber(field.value));
		const first = values.indexOf(null);
		fields.forEach((field, i) => field.setAttribute('aria-invalid', String(values[i] === null)));
		if (first !== -1) {
			add(
				result,
				'strong',
				'sy-error',
				variables[first] +
					tr(
						' needs an integer between −32767 and 32767. Write zero as 0.',
						' में −32767 से 32767 के बीच पूर्णांक लिखें। शून्य को 0 लिखें।',
					),
			);
			return;
		}
		const args = Object.fromEntries(variables.map((k, i) => [k, values[i]]));
		const line = JSON.stringify({ op: 'system', ...args });
		try {
			const ans = solve(line);
			if (!ans.ok) throw Error('Invalid result');
			explain(values, ans);
			request.textContent = line;
			reply.textContent = JSON.stringify(ans);
			example.hidden = false;
			lower.hidden = false;
		} catch {
			result.replaceChildren();
			add(
				result,
				'strong',
				'sy-error',
				tr(
					'Verification failed. Check the original files.',
					'जाँच पूरी नहीं हुई। मूल फ़ाइलें देखें।',
				),
			);
		}
	}
	function restore() {
		preset.value = String(current);
		fields.forEach((input, i) => (input.value = String(systems[current][i + 2])));
		update();
	}
	function localize() {
		root.lang = hi ? 'hi' : 'en';
		toggle.lang = hi ? 'en' : 'hi';
		toggle.textContent = hi ? 'English' : 'हिंदी';
		heading.textContent = tr('Find x and y', 'x और y निकालें');
		intro.textContent = tr('Choose an example', 'उदाहरण चुनें');
		reset.textContent = tr('Reset', 'फिर से');
		options.forEach((opt, i) => (opt.textContent = systems[i][hi ? 1 : 0]));
		custom.textContent = tr('Your equations', 'अपने समीकरण');
		tags.forEach((row, i) => row.setAttribute('aria-label', tr('Equation ', 'समीकरण ') + (i + 1)));
		fields.forEach((field, i) =>
			field.setAttribute(
				'aria-label',
				variables[i] +
					tr(
						[' · coefficient of x', ' · coefficient of y', ' · total'][i % 3],
						[' · x का गुणांक', ' · y का गुणांक', ' · कुल'][i % 3],
					),
			),
		);
		limits.textContent = tr(
			'Enter integers from −32767 to 32767. Editing a field updates the answer.',
			'−32767 से 32767 तक पूर्णांक लिखें। देवनागरी अंक भी चलेंगे।',
		);
		summary.textContent = tr('View the JSON request and result', 'JSON में सवाल और जवाब देखें');
		requestLabel.textContent = tr('Request', 'सवाल');
		replyLabel.textContent = tr('Result', 'जवाब');
	}
	preset.addEventListener('change', () => {
		if (preset.value !== 'edit') {
			current = Number(preset.value);
			restore();
		}
	});
	reset.addEventListener('click', restore);
	toggle.addEventListener('click', () => {
		hi = !hi;
		localize();
		update();
	});
	localize();
	restore();
}
