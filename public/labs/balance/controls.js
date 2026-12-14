function showTerms(terms) {
	let line = '';
	for (const [i, k] of terms.entries()) {
		if (!k) continue;
		const unit = ['x²', 'x', ''][i];
		const sign = k < 0 ? (line ? ' − ' : '−') : line ? ' + ' : '';
		line += sign + (unit && Math.abs(k) === 1 ? '' : Math.abs(k)) + unit;
	}
	return line || '0';
}

const fixes = {
	length: ['Keep the equation within 128 characters.', 'समीकरण में अधिकतम 128 अक्षर रखें।'],
	symbol: [
		'Use integer digits, x, ?, +, −, ×, *, parentheses or a square.',
		'पूर्णांक, x, ?, +, −, ×, *, कोष्ठक या वर्ग का इस्तेमाल करें।',
	],
	term: [
		'Enter a number, x, ? or a term in parentheses.',
		'कोई संख्या, x, ? या कोष्ठक में लिखा पद दें।',
	],
	operator: [
		'Use * to multiply, or add a missing + or −.',
		'गुणा के लिए * लिखें या छूटा हुआ + या − लगाएँ।',
	],
	close: ['Close the group with ).', 'कोष्ठक को ) से बंद करें।'],
	depth: ['Use at most eight levels of parentheses.', 'कोष्ठक की आठ से अधिक परतें न रखें।'],
	equal: ['Use exactly one = between the two sides.', 'दोनों तरफ़ के बीच केवल एक = लिखें।'],
	square: ['For a square use ^2 or ² once.', 'वर्ग के लिए एक बार ^2 या ² लिखें।'],
	degree: [
		'Each product can reach x² at most. Reduce the number of x factors.',
		'हर गुणनफल में x की घात 2 तक रखें। x के गुणनखंड कम करें।',
	],
	size: [
		'Keep each number and intermediate coefficient within ±10¹².',
		'हर संख्या और बीच के गुणांक ±10¹² के भीतर रखें।',
	],
	coefficient: [
		'After combining sides, the x² and x coefficients must each be within ±1000.',
		'दोनों तरफ़ के पद मिलाने पर x² और x के गुणांक ±1000 में रखें।',
	],
	target: [
		'The final number on the right must fit a signed 32-bit integer.',
		'दाईं ओर की अंतिम संख्या signed 32-bit पूर्णांक में आनी चाहिए।',
	],
	endpoint: [
		'Use an integer from −1000 to 1000 in 16 characters or fewer.',
		'−1000 से 1000 तक का पूर्णांक 16 या कम अक्षरों में लिखें।',
	],
	order: ['The first integer must be at most the last.', 'पहली संख्या आखिरी से बड़ी नहीं हो सकती।'],
};
const examples = [
	'2 + ? = 4',
	'3(x − 1) = 9',
	'x² = 4',
	'(x − 1)(x − 3) = 0',
	'2x = 3',
	'x + 1 = 1 + x',
];

export function mountBalance(root, solve, calculate, locale) {
	const el = (tag, cls = '', text = '') => {
		const child = document.createElement(tag);
		if (cls) child.className = 'ba-' + cls;
		child.textContent = text;
		return child;
	};
	function button(text, fn, style = '') {
		const b = el('button', style, text);
		b.type = 'button';
		b.addEventListener('click', fn);
		return b;
	}
	function field(label, initial, name) {
		const wrapper = el('label', 'field', label);
		const input = el('input', name);
		input.type = 'text';
		input.spellcheck = false;
		input.autocomplete = 'off';
		input.autocapitalize = 'off';
		input.dir = 'ltr';
		input.value = initial;
		wrapper.append(input);
		return { input, wrapper };
	}
	const status = (cls) => {
		const n = el('div', cls);
		n.setAttribute('role', 'status');
		n.setAttribute('aria-atomic', 'true');
		return n;
	};
	function draw(language, values, run, trial) {
		root.lang = language;
		const hi = language === 'hi';
		const l = (en, hindi) => (hi ? hindi : en);
		const top = el('div', 'row');
		const lang = button(
			l('हिंदी', 'English'),
			() => {
				draw(l('hi', 'en'), [formula.value, low.value, high.value], !stale, current);
				root.querySelector('.ba-lang').focus();
			},
			'lang',
		);
		lang.lang = l('hi', 'en');
		top.append(el('strong', 'eyebrow', l('Find the missing number', 'गायब संख्या खोजें')), lang);
		const form = el('form', 'form');
		const { input: formula, wrapper } = field(l('Equation', 'समीकरण'), values[0], 'equation');
		const submit = el('button', 'go', l('Solve', 'हल करें'));
		submit.type = 'submit';
		const prompt = el('div', 'prompt');
		prompt.append(wrapper, submit);
		const samples = el('div', 'samples');
		examples.forEach((example) => {
			const text = hi ? example.replace(/[0-9]/g, (n) => '०१२३४५६७८९'[+n]) : example;
			samples.append(
				button(text, () => {
					formula.value = text;
					submitAnswer();
				}),
			);
		});
		const limits = el('div', 'limits');
		const start = field(l('First x', 'पहला x'), values[1], 'low');
		const end = field(l('Last x', 'आखिरी x'), values[2], 'high');
		const low = start.input,
			high = end.input;
		limits.append(
			start.wrapper,
			end.wrapper,
			el(
				'span',
				'hint',
				l(
					'Include both ends, from −1000 to 1000.',
					'दोनों छोर शामिल हैं। सीमा −1000 से 1000 तक है।',
				),
			),
		);
		form.append(prompt, samples, limits);
		const message = status('message');
		const content = el('div', 'content');
		root.replaceChildren(top, form, message, content);
		let current = trial,
			stale = !run;
		const inputs = { equation: formula, low, high };
		function clear() {
			stale = true;
			current = undefined;
			for (const input of Object.values(inputs)) input.removeAttribute('aria-invalid');
			message.replaceChildren();
			content.replaceChildren();
		}
		form.addEventListener('input', clear);
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			submitAnswer();
		});
		function submitAnswer(restore) {
			clear();
			let data;
			try {
				data = calculate(solve, formula.value, low.value, high.value);
			} catch {
				message.textContent = l(
					'The result could not be verified.',
					'उत्तर की जाँच पूरी नहीं हुई।',
				);
				return;
			}
			stale = false;
			const { result, inspect } = data;
			if (!result.ok) {
				const { field, position, code } = result.error;
				const input = inputs[field];
				const where = {
					equation: l('Equation', 'समीकरण'),
					low: l('First x', 'पहला x'),
					high: l('Last x', 'आखिरी x'),
				};
				const label =
					where[field] + (field === 'equation' ? l(', position ', ', स्थान ') + position : '');
				message.append(el('p', 'warning', label + ' · ' + l(...fixes[code])));
				input.setAttribute('aria-invalid', 'true');
				if (restore === undefined) {
					input.focus();
					input.setSelectionRange(position - 1, position);
				}
				return;
			}
			const { a, b, target, low: min, high: max } = result.request;
			const all = result.status === 'all';
			const answer = all
				? min === max
					? 'x = ' + min
					: l('Every integer in range', 'सीमा का हर पूर्णांक')
				: result.count
					? 'x = ' + result.values.join(l(' or ', ' या '))
					: l('No integer in range', 'इस सीमा में कोई पूर्णांक नहीं');
			let line =
				l('Checked ', 'कुल ') +
				result.checked +
				l(' values from ', ' मान जाँचे, ') +
				min +
				l(' to ', ' से ') +
				max +
				l('.', ' तक।');
			if (!result.count && result.linear) {
				const { numerator: n, denominator: d } = result.linear;
				line +=
					d === 1
						? ' x = ' + n + l(' is outside the interval.', ' सीमा के बाहर है।')
						: ' x = ' + n + '/' + d + l(' is not an integer.', ' पूर्णांक नहीं है।');
			}
			const panel = el('div', 'summary');
			panel.append(el('strong', 'answer', answer), el('p', 'caption', line));
			message.append(panel);
			const shift = result.expanded.left[2];
			const rightValue = result.expanded.right[2];
			const difference = shift
				? rightValue + (shift > 0 ? ' − ' : ' + ') + Math.abs(shift) + ' = '
				: '';
			const reduced = showTerms([a, b, 0]) + ' = ' + difference + target;
			const steps = el('ol', 'steps');
			const add = (label, value) => {
				const row = el('li');
				row.append(el('span', 'hint', label), el('strong', 'math', value));
				steps.append(row);
			};
			add(
				l('Expand both sides', 'दोनों तरफ़ के पद खोलें'),
				showTerms(result.expanded.left) + ' = ' + showTerms(result.expanded.right),
			);
			add(
				l('Move x terms left and constants right', 'x वाले पद बाईं ओर और संख्याएँ दाईं ओर रखें'),
				reduced,
			);
			if (a === 0 && b !== 0 && b !== 1) {
				const { numerator: n, denominator: d } = result.linear;
				add(
					l('Divide both sides by ' + b, 'दोनों तरफ़ ' + b + ' से भाग दें'),
					'x = ' + n + (d === 1 ? '' : '/' + d),
				);
			}
			const check = el('div', 'check');
			const choice = el('div', 'samples');
			const compare = status('pair');
			const tryIt = el('div', 'try');
			const prev = button('−', () => show(current - 1));
			const next = button('+', () => show(current + 1));
			prev.setAttribute('aria-label', l('Decrease x', 'x एक घटाएँ'));
			next.setAttribute('aria-label', l('Increase x', 'x एक बढ़ाएँ'));
			const slider = el('input', 'slider');
			slider.type = 'range';
			slider.min = min;
			slider.max = max;
			slider.step = 1;
			slider.setAttribute('aria-label', l('Value of x', 'x का मान'));
			slider.addEventListener('input', () => show(slider.valueAsNumber));
			const output = el('strong', 'value');
			function show(x) {
				const observation = inspect(x);
				current = x;
				output.textContent = 'x = ' + x;
				slider.value = x;
				prev.disabled = x === min;
				next.disabled = x === max;
				const { left, right, equal } = observation;
				compare.dataset.equal = String(equal);
				const side = (caption, value) => {
					const box = el('div', 'side');
					box.append(el('span', 'hint', caption), el('strong', 'math', value));
					return box;
				};
				compare.replaceChildren(
					side(l('Left', 'बाईं ओर'), left),
					el('strong', 'mark', equal ? '=' : '≠'),
					side(l('Right', 'दाईं ओर'), right),
					el(
						'span',
						'verdict',
						'x = ' +
							x +
							' · ' +
							(equal ? l('Matches', 'बराबर है') : l('Different values', 'मान अलग हैं')),
					),
				);
			}
			for (const x of new Set(result.values ?? [min, max]))
				choice.append(button('x = ' + x, () => show(x)));
			const inspectRow = el('div', 'row');
			inspectRow.append(
				el('strong', 'eyebrow', l('Substitute in the original', 'मूल समीकरण में रखकर देखें')),
				choice,
			);
			tryIt.append(prev, slider, next, output);
			check.append(inspectRow, compare, tryIt);
			show(restore ?? result.values?.[0] ?? Math.min(max, Math.max(min, 0)));
			content.append(steps, check);
			const details = el('details', 'payload');
			details.append(
				el(
					'summary',
					'',
					l('Use this calculation in another program', 'इस गणना को दूसरे प्रोग्राम में चलाएँ'),
				),
			);
			const { op, ...args } = result.request;
			for (const [title, value] of [
				[l('JSON line for solve.mjs', 'solve.mjs के लिए JSON'), result.request],
				[l('Arguments for zryna_roots', 'zryna_roots के इनपुट'), args],
			]) {
				const label = el('label', 'field', title);
				const area = el('textarea');
				area.readOnly = true;
				area.rows = 3;
				area.value = JSON.stringify(value);
				area.dir = 'ltr';
				label.append(area);
				const copied = status('hint');
				const copy = button(l('Copy', 'कॉपी करें'), async () => {
					try {
						await navigator.clipboard.writeText(area.value);
						copied.textContent = l('Copied.', 'कॉपी हो गया।');
					} catch {
						if (!area.isConnected) return;
						area.focus();
						area.select();
						copied.textContent = l(
							'Selected. Use Copy on your device.',
							'चुन लिया है। अब डिवाइस पर कॉपी करें।',
						);
					}
				});
				const actions = el('div', 'samples');
				actions.append(copy, copied);
				details.append(label, actions);
			}
			content.append(details);
		}
		if (run) submitAnswer(trial);
	}
	const hindi = locale === 'hi';
	draw(hindi ? 'hi' : 'en', [hindi ? '२ + ? = ४' : examples[0], '-1000', '1000'], true);
}
