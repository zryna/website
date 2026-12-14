const presets = [
	['2 + x = 4', '2 + x = 4', 1, 2, 4, 2],
	['Three equal bags', 'तीन बराबर थैले', 3, 2, 8, 1],
	['A fraction', 'भिन्न', 2, 1, 4, null],
	['Any integer', 'कोई भी पूर्णांक', 0, 4, 4, -7],
	['A conflict', 'विरोधाभास', 0, 4, 8, null],
	['A false match', 'भ्रामक उत्तर', 2, -2147483648, 2147483646, -1],
	['Out of range', 'सीमा से बाहर', 1, -1, 2147483647, -2147483648],
];

const examples = [
	['Use numbers above', 'ऊपर के मान', { op: 'linear' }],
	['Missing addend', 'जोड़ में खाली जगह', { op: 'addend', known: 2, total: 4 }],
	['Polynomial value', 'बहुपद का मान', { op: 'evaluate', a: 1, b: -5, c: 6, x: 2 }],
	[
		'All integer roots',
		'पूर्णांक मूल',
		{ op: 'roots', a: 1, b: -5, c: 6, target: 0, low: -10, high: 10 },
	],
	['Position', 'स्थिति', { op: 'position', initial: 2, acceleration: 1, seconds: 4 }],
	[
		'Initial velocity',
		'शुरुआती वेग',
		{ op: 'velocity', targetHalfCm: 32, acceleration: 1, seconds: 4 },
	],
	[
		'Arrival times',
		'पहुँचने का समय',
		{ op: 'time', initial: -4, acceleration: 2, targetHalfCm: -6 },
	],
	['Two readings', 'दो माप', { op: 'fit', t1: 1, h1: 3, t2: 2, h2: 7, at: 3 }],
];

const advice = {
	length: ['Use at most 512 bytes.', 'अधिकतम 512 बाइट लिखें।'],
	syntax: [
		'Use one line of ASCII JSON without escapes.',
		'एक पंक्ति में ASCII JSON लिखें। एस्केप का प्रयोग न करें।',
	],
	shape: ['Send one JSON object.', 'एक JSON ऑब्जेक्ट भेजें।'],
	duplicate: ['Use each key once.', 'हर कुंजी एक बार लिखें।'],
	operation: ['Choose one of the eight operations.', 'आठ में से एक गणना चुनें।'],
	unexpected: ['Remove extra fields.', 'अतिरिक्त फ़ील्ड हटाएँ।'],
	integer: ['Use plain integers such as -2, 0 or 3.', 'पूर्णांक लिखें। ऋण चिह्न के लिए - लिखें।'],
	missing: ['Add the missing field.', 'छूटी हुई फ़ील्ड भरें।'],
	range: ['Check the allowed range for this field.', 'इस फ़ील्ड की सीमा जाँचें।'],
	order: ['Use low ≤ high.', 'low का मान high से बड़ा न रखें।'],
};

export function parseInteger(text) {
	const digits = text
		.trim()
		.replace(/−/g, '-')
		.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966));
	if (!/^(?:0|-?[1-9][0-9]*)$/.test(digits)) return null;
	const n = Number(digits);
	return n >= -2147483648 && n <= 2147483647 ? n : null;
}

function element(parent, name, cls = '') {
	const node = document.createElement(name);
	if (cls) node.className = cls;
	parent.append(node);
	return node;
}

export function mountCompute(root, solve, language) {
	const translations = [];
	function label(parent, tag, en, hi, cls) {
		const node = element(parent, tag, cls);
		translations.push([node, en, hi]);
		return node;
	}
	const tr = (en, hi) => (language === 'hi' ? hi : en);
	const top = element(root, 'div', 'c-row');
	label(top, 'strong', 'Find the missing input', 'अज्ञात मान निकालें');
	const toggle = element(top, 'button');
	toggle.type = 'button';
	const picker = element(root, 'label', 'c-picker');
	label(picker, 'span', 'Try an example', 'उदाहरण चुनें');
	const select = element(picker, 'select');
	for (const [en, hi] of presets) label(select, 'option', en, hi);
	const custom = label(select, 'option', 'Your numbers', 'आपकी संख्याएँ');
	custom.disabled = true;

	const group = element(root, 'fieldset');
	label(group, 'legend', 'a × x + b = c', 'a × x + b = c');
	const grid = element(group, 'div', 'c-grid');
	const fields = {};
	for (const [field, en, hi] of [
		['a', 'Multiplier', 'गुणक'],
		['b', 'Added', 'जोड़ें'],
		['c', 'Target', 'लक्ष्य'],
		['x', 'Try (optional)', 'जाँचें (वैकल्पिक)'],
	]) {
		const holder = element(grid, 'label');
		label(holder, 'span', field + ' · ' + en, field + ' · ' + hi);
		const input = element(holder, 'input');
		input.type = 'text';
		input.autocomplete = 'off';
		input.spellcheck = false;
		input.name = field;
		input.setAttribute('aria-describedby', 'compute-range');
		fields[field] = input;
	}
	label(
		root,
		'p',
		'Integers from −2147483648 to 2147483647. Leave x blank to solve only.',
		'−2147483648 से 2147483647 तक पूर्णांक भरें। सिर्फ़ हल चाहिए तो x खाली रखें।',
		'c-note',
	).id = 'compute-range';
	const panel = element(root, 'div', 'c-answer');
	panel.setAttribute('role', 'status');
	panel.setAttribute('aria-atomic', 'true');
	const title = element(panel, 'strong');
	const work = element(panel, 'div');
	const verdict = element(panel, 'div', 'c-check');
	const reveal = label(
		root,
		'button',
		'Use these numbers in JSON',
		'इन्हीं संख्याओं से JSON बनाएँ',
	);
	reveal.type = 'button';

	function readFields() {
		const record = { op: 'linear' };
		const invalid = [];
		for (const [key, input] of Object.entries(fields)) {
			input.removeAttribute('aria-invalid');
			if (key === 'x' && !input.value.trim()) continue;
			const n = parseInteger(input.value);
			if (n === null) {
				invalid.push(key);
				input.setAttribute('aria-invalid', 'true');
			} else record[key] = n;
		}
		return { record, invalid };
	}

	function showAnswer() {
		const { record, invalid } = readFields();
		if (list.value === 'linear') {
			line.value = invalid.length ? '' : JSON.stringify(record);
			reply.textContent = message.textContent = '';
			if (line.value) runLine();
		}
		work.textContent = verdict.textContent = '';
		reveal.disabled = true;
		panel.dataset.state = 'error';
		if (invalid.length) {
			title.textContent =
				tr('Enter an integer in range for ', 'इनमें सीमा के भीतर पूर्णांक भरें — ') +
				invalid.join(', ');
			return;
		}
		let result;
		try {
			result = solve(JSON.stringify(record));
			if (!result.ok) throw new Error();
		} catch {
			title.textContent = tr('Cannot verify the result.', 'उत्तर की जाँच पूरी नहीं हुई।');
			return;
		}
		reveal.disabled = false;
		panel.dataset.state = result.status;
		const { a, b, c, x } = record;
		const delta = BigInt(c) - BigInt(b);
		const signed = (n) => (n < 0 ? '(' + n + ')' : String(n));
		const substitute = (n) => {
			const value = BigInt(a) * BigInt(n) + BigInt(b);
			return a + ' × ' + signed(n) + ' + ' + signed(b) + ' = ' + value;
		};
		const first = c + ' − ' + signed(b) + ' = ' + delta;
		switch (result.status) {
			case 'one':
				title.textContent = 'x = ' + result.value;
				work.textContent =
					first +
					'\n' +
					delta +
					' ÷ ' +
					signed(a) +
					' = ' +
					result.value +
					'\n' +
					substitute(result.value);
				break;
			case 'none':
				title.textContent = tr('No integer solution', 'कोई पूर्णांक हल नहीं');
				work.textContent = !a
					? '0 × x + ' + signed(b) + ' ≠ ' + c
					: first +
						'\n' +
						tr('The division leaves a remainder.', 'भाग देने पर शेष बचता है।') +
						'  ' +
						delta +
						' ÷ ' +
						signed(a);
				break;
			case 'all':
				title.textContent = tr('Every allowed x works', 'सीमा का हर x सही है');
				work.textContent = '0 × x + ' + signed(b) + ' = ' + c;
				break;
			case 'outside':
				title.textContent = tr('Outside the input range', 'उत्तर सीमा से बाहर है');
				work.textContent = first + '\n' + delta + ' ÷ ' + signed(a) + ' = ' + delta / BigInt(a);
		}
		if (x !== undefined) {
			verdict.textContent = result.matches
				? tr('Your value works.', 'आपका मान सही है।')
				: tr('Try again. ', 'फिर कोशिश करें। ') + substitute(x) + ' ≠ ' + c;
			verdict.classList.toggle('c-miss', !result.matches);
		}
	}

	const editor = element(root, 'div', 'c-editor');
	const toolbar = element(editor, 'label', 'c-picker');
	label(toolbar, 'span', 'Load a JSON example', 'JSON उदाहरण चुनें');
	const list = element(toolbar, 'select');
	for (const [en, hi, { op }] of examples)
		label(list, 'option', op + ' · ' + en, op + ' · ' + hi).value = op;
	const current = label(list, 'option', 'Edited request', 'बदला हुआ अनुरोध');
	current.disabled = true;
	const inputLabel = element(editor, 'label');
	label(inputLabel, 'span', 'Request · one line', 'अनुरोध · एक पंक्ति');
	const line = element(inputLabel, 'textarea');
	line.rows = 3;
	line.spellcheck = false;
	line.autocapitalize = 'off';
	const buttons = element(editor, 'div', 'c-row');
	const run = label(buttons, 'button', 'Run request', 'गणना करें', 'c-run');
	run.type = 'button';
	label(buttons, 'span', 'Up to 512 ASCII bytes', 'अधिकतम 512 ASCII बाइट', 'c-note');
	const output = element(editor, 'div', 'c-json');
	output.setAttribute('role', 'status');
	output.setAttribute('aria-atomic', 'true');
	label(output, 'strong', 'Response', 'उत्तर');
	const reply = element(output, 'pre');
	const message = element(output, 'div', 'c-note');

	function runLine() {
		message.textContent = '';
		try {
			const result = solve(line.value);
			reply.textContent = JSON.stringify(result, null, 2);
			if (!result.ok) message.textContent = tr(...advice[result.error.code]);
		} catch {
			reply.textContent = tr('Cannot verify the result.', 'उत्तर की जाँच पूरी नहीं हुई।');
		}
	}

	function choose() {
		const values = presets[select.selectedIndex].slice(2);
		Object.values(fields).forEach((field, i) => (field.value = values[i] ?? ''));
		showAnswer();
	}
	function translate() {
		root.lang = language;
		toggle.lang = tr('hi', 'en');
		toggle.textContent = tr('हिंदी', 'English');
		for (const [node, en, hi] of translations) node.textContent = tr(en, hi);
	}
	select.addEventListener('change', choose);
	group.addEventListener('input', () => {
		select.selectedIndex = presets.length;
		showAnswer();
	});
	reveal.addEventListener('click', () => {
		list.value = 'linear';
		showAnswer();
		line.focus();
	});
	list.addEventListener('change', () => {
		if (list.value === 'linear') {
			showAnswer();
			return;
		}
		line.value = JSON.stringify(examples[list.selectedIndex][2]);
		runLine();
	});
	line.addEventListener('input', () => {
		list.selectedIndex = examples.length;
		reply.textContent = message.textContent = '';
	});
	run.addEventListener('click', runLine);
	toggle.addEventListener('click', () => {
		language = tr('hi', 'en');
		translate();
		showAnswer();
		if (list.value !== 'linear' && reply.textContent) runLine();
	});
	translate();
	choose();
}
