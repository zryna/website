export function mountLesson(bundled, { createSolver, operations }, presentation) {
	const {
		view,
		textOf,
		block,
		num,
		cm,
		statusLabel,
		names,
		examples,
		headings,
		inputHints,
		answerLabel,
		reasoning,
		checkResult,
	} = presentation;
	let solver, current;
	const format = JSON.stringify;
	const fromDigits = (s) =>
		s
			.trim()
			.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
			.replaceAll('−', '-');
	const rawInputs = () => Array.from(view('fields').querySelectorAll('input'));
	const choice = (value, title) => {
		const option = block('option', title);
		option.value = String(value);
		return option;
	};
	const mark = (id, ok) => view(id).setAttribute('aria-invalid', String(!ok));
	const message = (value, failed = false) => {
		textOf('message', value);
		view('message').classList.toggle('fail', failed);
	};
	const selectSource = () => textOf('source', bundled.source[view('file').value]);
	function chooseQuestion(q) {
		const op = q.op;
		view('topic').value = op;
		const [heading, intro, fn, method, note] = headings[op];
		document.querySelector('h1').textContent = heading;
		document.querySelector('.intro').textContent = intro;
		textOf('functionName', fn);
		textOf('instruction', method);
		textOf('fieldNote', note);
		const preset = bundled.questions
			.map((e, i) => (e.op === op ? choice(i, examples[i]) : null))
			.filter(Boolean);
		const custom = choice('user', 'आपका सवाल');
		custom.disabled = true;
		view('example').replaceChildren(...preset, custom);
		view('fields').replaceChildren(
			...Object.entries(operations[op]).map(([key, range]) => {
				const label = block('label', names[key]);
				if (range[1] > 1000) label.className = 'wide';
				const input = document.createElement('input');
				input.id = 'field-' + key;
				input.name = key;
				input.inputMode = range[0] < 0 ? 'text' : 'numeric';
				input.autocomplete = 'off';
				input.spellcheck = false;
				input.value = String(q[key]);
				input.setAttribute('aria-describedby', 'fieldNote');
				input.addEventListener('input', () => {
					try {
						updateInputs();
					} catch {
						stopLesson();
					}
				});
				label.append(input);
				return label;
			}),
		);
		view('file').value = ['roots', 'evaluate'].includes(op) ? 'equations.zry' : 'motion.zry';
		selectSource();
	}
	function batch(active) {
		view('copy').disabled = !active;
		view('save').disabled = !active;
	}
	function clearOutput(note, explain = '', status = '') {
		current = null;
		textOf('case', status);
		textOf('equation', '');
		textOf('value', note);
		textOf('explain', explain);
		view('proof').replaceChildren();
		view('observations').hidden = true;
		view('response').value = '';
		batch(false);
	}
	function reportProblem(r, mode) {
		const { code, field } = r.error;
		const detail = (field ? names[field] + ' · ' : '') + inputHints[code];
		clearOutput(mode === 'json' ? 'JSON जाँचें' : 'इनपुट जाँचें', detail, code);
		if (mode === 'json') {
			mark('request', false);
			view('response').value = format(r);
			view('copy').disabled = false;
		} else {
			view('request').value = '';
			if (field) mark('field-' + field, false);
		}
		message(detail, true);
	}
	function showTable() {
		if (!current) return;
		const { q, r } = current;
		const initial = q.op === 'velocity' ? r.values?.[0] : q.initial;
		if (initial === undefined) return;
		const max = q.op === 'time' ? 60 : q.seconds;
		const first = Number(view('window').value);
		const last = Math.min(first + 9, max);
		const target = q.op === 'position' ? r.value : q.targetHalfCm;
		const table = document.createElement('table');
		const header = table.createTHead().insertRow();
		for (const heading of ['समय (s)', 'वेग (cm/s)', 'स्थिति (cm)']) {
			const cell = block('th', heading);
			cell.scope = 'col';
			header.append(cell);
		}
		const body = table.createTBody();
		for (let step = first; step <= last; step++) {
			const position = solver(
				format({ op: 'position', initial, acceleration: q.acceleration, seconds: step }),
			);
			checkResult(position.ok);
			const hit = target === position.value;
			const row = body.insertRow();
			if (hit) row.setAttribute('data-hit', '');
			row.insertCell().textContent = String(step);
			row.insertCell().textContent = num(initial + step * q.acceleration);
			row.insertCell().textContent = num(position.value / 2) + (hit ? ' ✓' : '');
		}
		view('data').replaceChildren(table);
		textOf(
			'observationNote',
			'✓ वाली पंक्ति में स्थिति ' +
				cm(target) +
				' है। हर सेकंड के अंत में नया वेग पिछले वेग और त्वरण का योग है।',
		);
	}
	function observations(q, r) {
		const available =
			['position', 'time'].includes(q.op) || (q.op === 'velocity' && r.status === 'one');
		view('observations').hidden = !available;
		if (!available) return;
		const max = q.op === 'time' ? 60 : q.seconds;
		const list = [];
		for (let i = 0; i <= max; i += 10)
			list.push(choice(i, i === max ? i + ' s' : i + '–' + Math.min(i + 9, max) + ' s'));
		view('window').replaceChildren(...list);
		const focus = q.op === 'time' ? (r.values?.[0] ?? 0) : max;
		view('window').value = String(Math.floor(focus / 10) * 10);
		view('timeLabel').hidden = list.length === 1;
		showTable();
	}
	function show(q, r) {
		const verified = reasoning(q, r, solver);
		const canonical = { op: q.op };
		for (const key of Object.keys(operations[q.op])) canonical[key] = q[key];
		const index = bundled.questions.findIndex((s) => format(s) === format(canonical));
		view('example').value = index === -1 ? 'user' : String(index);
		textOf('case', r.wrapped ? 'i32 में wrap' : statusLabel[r.status]);
		textOf('equation', verified.equation);
		textOf('value', answerLabel(q, r));
		textOf('explain', verified.explain);
		view('proof').replaceChildren(...verified.lines.map((line) => block('p', line)));
		current = { q: canonical, r };
		view('request').value = format(canonical);
		mark('request', true);
		view('response').value = format(r);
		message('');
		batch(true);
		observations(canonical, r);
	}
	function updateInputs() {
		const q = { op: view('topic').value };
		view('example').value = 'user';
		mark('request', true);
		let invalidInput;
		for (const field of rawInputs()) {
			const s = fromDigits(field.value);
			const valid = /^(0|-?[1-9][0-9]*)$/.test(s);
			const [lo, hi] = operations[q.op][field.name];
			const inRange = valid && s.length <= 11 && Number(s) >= lo && Number(s) <= hi;
			mark(field.id, inRange);
			if (!inRange) {
				invalidInput ??= {
					ok: false,
					error: { code: valid ? 'range' : 'integer', field: field.name },
				};
			} else q[field.name] = Number(s);
		}
		if (invalidInput) return reportProblem(invalidInput, 'form');
		const result = solver(format(q));
		if (!result.ok) return reportProblem(result, 'form');
		show(q, result);
	}
	function loadExample(i) {
		chooseQuestion(bundled.questions[i]);
		updateInputs();
	}
	function reset() {
		loadExample(bundled.questions.findIndex((s) => s.op === view('topic').value));
	}
	function runJson() {
		const line = view('request').value;
		const r = solver(line);
		if (!r.ok) return reportProblem(r, 'json');
		const q = JSON.parse(line);
		chooseQuestion(q);
		show(q, r);
		message('सवाल चल गया। ऊपर समाधान और जाँच देखें।');
	}
	function save(name, body) {
		const href = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = href;
		link.download = name;
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(href), 10000);
	}
	async function copyResponse() {
		const output = view('response');
		try {
			await navigator.clipboard.writeText(output.value);
			message('उत्तर कॉपी हो गया।');
		} catch {
			output.focus();
			output.select();
			message('उत्तर चुन लिया है। Ctrl+C या डिवाइस का कॉपी विकल्प इस्तेमाल करें।');
		}
	}
	function stopLesson() {
		view('workspace').disabled = true;
		view('health').classList.add('fail');
		textOf('health', 'प्रोग्राम की जाँच विफल हुई।');
		clearOutput('गणना रोक दी गई', 'मूल फ़ाइल को WebAssembly वाले आधुनिक browser में फिर खोलें।');
	}
	function listen(id, event, fn) {
		view(id).addEventListener(event, () => {
			try {
				fn();
			} catch {
				stopLesson();
			}
		});
	}
	async function boot() {
		solver = await createSolver((file) =>
			Uint8Array.from(atob(bundled.modules[file]), (c) => c.charCodeAt(0)),
		);
		checkResult(
			bundled.questions.length === examples.length && bundled.expected.length === examples.length,
		);
		for (const [i, q] of bundled.questions.entries())
			checkResult(format(solver(format(q))) === format(bundled.expected[i]));
		listen('topic', 'change', reset);
		listen('example', 'change', () => loadExample(Number(view('example').value)));
		listen('reset', 'click', reset);
		listen('window', 'change', showTable);
		listen('request', 'input', () => {
			clearOutput('JSON चलाएँ', 'नए सवाल का उत्तर देखने के लिए नीचे JSON चलाएँ दबाएँ।');
			mark('request', true);
			message('JSON बदला है। पिछले इनपुट से वापस भरने के लिए इनपुट से भरें चुनें।');
		});
		listen('run', 'click', runJson);
		listen('restore', 'click', updateInputs);
		listen('file', 'change', selectSource);
		listen('download', 'click', () => save(view('file').value, bundled.source[view('file').value]));
		listen('save', 'click', () => save('question.jsonl', format(current.q) + '\n'));
		listen('copy', 'click', copyResponse);
		loadExample(0);
		textOf('health', 'ऑफ़लाइन · 13 जाँचें सफल');
		view('workspace').disabled = false;
	}
	boot().catch(stopLesson);
}
