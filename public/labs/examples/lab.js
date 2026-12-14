import { catalog, single } from './catalog.js';
import { matches } from './search.js';

function mount(root, groups) {
	let language = 'en';
	let active = 'example-01';
	let source = '';
	let snapshot = '';
	let serial = 0;
	const pick = (en, hi) => (language === 'hi' ? hi : en);
	const node = (parent, tag, cls) => {
		const el = document.createElement(tag);
		if (cls) el.className = 'ex-' + cls;
		parent.append(el);
		return el;
	};
	const labels = [];
	function text(parent, tag, cls, en, hi) {
		const el = node(parent, tag, cls);
		labels.push(() => {
			el.textContent = pick(en, hi);
		});
		return el;
	}
	function button(parent, en, hi, handler, cls = '') {
		const el = text(parent, 'button', cls, en, hi);
		el.type = 'button';
		el.addEventListener('click', handler);
		return el;
	}
	function field(parent, type, en, hi) {
		const label = node(parent, 'label', 'field');
		text(label, 'span', '', en, hi);
		return node(label, type);
	}
	const header = node(root, 'div', 'row');
	const count = node(header, 'span', 'badge');
	count.setAttribute('role', 'status');
	const languages = node(header, 'div', 'switch');
	const en = button(languages, 'English', 'English', () => localize('en'));
	const hi = button(languages, 'हिंदी', 'हिंदी', () => localize('hi'));
	en.lang = 'en';
	hi.lang = 'hi';
	const fields = node(root, 'div', 'filters');
	const query = field(
		fields,
		'input',
		'Find by topic, function or number',
		'विषय, फ़ंक्शन या नंबर खोजें',
	);
	query.type = 'search';
	query.maxLength = 96;
	query.autocomplete = 'off';
	query.spellcheck = false;
	const results = field(fields, 'select', 'Example', 'उदाहरण');
	const reset = button(fields, 'Reset', 'सभी दिखाएँ', () => {
		query.value = '';
		filter();
		query.focus();
	});
	const panel = node(root, 'div', 'panel');
	const card = node(panel, 'div', 'card');
	const number = node(card, 'div', 'number');
	const formula = node(card, 'strong', 'formula');
	const request = node(card, 'p', 'ask');
	const call = node(card, 'code', 'call');
	const reason = node(card, 'p', 'why');
	const links = node(card, 'div', 'links');
	const actions = node(panel, 'div', 'actions');
	button(actions, 'Copy JSON', 'JSON कॉपी करें', () => copy(snapshot), 'primary');
	const download = text(actions, 'a', 'save', 'Save JSON', 'JSON सेव करें');
	button(actions, 'Copy link', 'लिंक कॉपी करें', () => {
		const url = new URL(location.pathname, location.origin);
		url.hash = active + (language === 'hi' ? '-hi' : '');
		copy(url.href);
	});
	const message = node(panel, 'div', 'notice');
	message.setAttribute('role', 'status');
	const manual = field(panel, 'textarea', 'Select and copy', 'चुनकर कॉपी करें');
	manual.readOnly = true;
	manual.parentElement.hidden = true;
	const sourceRow = node(panel, 'div', 'source');
	const files = field(sourceRow, 'select', 'Source and imports', 'सोर्स और इम्पोर्ट');
	button(sourceRow, 'Copy file', 'फ़ाइल कॉपी करें', () => copy(code.textContent));
	const code = node(panel, 'pre', 'code');
	code.dir = 'ltr';
	code.tabIndex = 0;
	const usage = node(panel, 'div', 'usage');
	const note = node(usage, 'p', 'note');
	text(
		usage,
		'p',
		'folder',
		'Run from Zryna-Practice. Choose a fresh --name for each repeat.',
		'Zryna-Practice फ़ोल्डर में चलाएँ। दोबारा चलाने पर --name बदलें।',
	);
	const command = node(usage, 'pre', 'argv');
	command.dir = 'ltr';
	command.tabIndex = 0;
	button(usage, 'Copy command', 'कमांड कॉपी करें', () => copy(command.textContent));
	const empty = node(root, 'div', 'empty');
	text(
		empty,
		'p',
		'',
		'Try "2 + x = 4", "roots", or "example-39".',
		'“2 + x = 4”, “वेग” या “३९” आज़माएँ।',
	);
	let url;
	function resetCopy() {
		serial++;
		message.textContent = '';
		manual.value = '';
		manual.parentElement.hidden = true;
	}
	async function copy(value) {
		resetCopy();
		const request = serial;
		try {
			await navigator.clipboard.writeText(value);
			if (request === serial) message.textContent = pick('Copied.', 'कॉपी हुआ।');
		} catch {
			if (request !== serial) return;
			manual.value = value;
			manual.parentElement.hidden = false;
			manual.focus();
			manual.select();
		}
	}
	function clearDownload() {
		if (url) URL.revokeObjectURL(url);
		url = undefined;
		download.removeAttribute('href');
		download.removeAttribute('download');
	}
	function choose(name) {
		query.value = '';
		active = name;
		source = '';
		filter();
		results.focus();
	}
	function present() {
		resetCopy();
		clearDownload();
		const hit = hits.find((h) => h.example.name === active);
		empty.hidden = Boolean(hit);
		panel.hidden = !hit;
		if (!hit) {
			snapshot = '';
			files.onchange = null;
			files.replaceChildren();
			links.replaceChildren();
			for (const element of [number, formula, request, call, reason, note])
				element.textContent = '';
			code.textContent = '';
			command.textContent = '';
			return;
		}
		const { group, example } = hit;
		const record = single(group, active);
		snapshot = JSON.stringify(record, null, 2) + '\n';
		url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }));
		download.href = url;
		download.download = 'zryna-0.2.3-' + active + '.json';
		const { problem, task, reasoning } = example.explanation[language];
		number.textContent = active.slice(-2) + ' · ' + group.title[language] + ' · ' + group.project;
		formula.textContent = problem;
		request.textContent = task;
		reason.textContent = reasoning;
		const value = example.expected;
		call.textContent =
			example.export +
			'(' +
			example.inputs.map((x) => x.value).join(', ') +
			') → ' +
			value.type +
			' ' +
			value.value;
		note.textContent = group.notes[language];
		links.replaceChildren();
		for (const row of example.related) {
			const name = row.name;
			const btn = buttonLink(links, name, row.export + ' → ' + row.expected.value);
			btn.title = pick('Open ', 'खोलें ') + name;
		}
		files.replaceChildren(...example.modules.map((name) => new Option(name, name)));
		source = example.modules.includes(source) ? source : example.entry;
		files.value = source;
		const render = () => {
			resetCopy();
			source = files.value;
			code.textContent = record.files.find((f) => f.path === source).text;
			code.scrollTop = 0;
			code.scrollLeft = 0;
		};
		files.onchange = render;
		render();
		command.textContent = example.argv.join(' ');
	}
	function buttonLink(parent, name, title) {
		const el = node(parent, 'button');
		el.type = 'button';
		el.textContent = name.slice(-2) + ' · ' + title;
		el.addEventListener('click', () => choose(name));
		return el;
	}
	let hits = [];
	function filter() {
		hits = matches(groups, query.value);
		if (!hits.some((h) => h.example.name === active)) {
			active = hits[0]?.example.name ?? '';
			source = '';
		}
		count.textContent = hits.length + pick(' of 70 examples', ' / 70 उदाहरण');
		reset.disabled = query.value.length === 0;
		results.disabled = !hits.length;
		results.replaceChildren(
			...hits.map(
				({ example }) =>
					new Option(
						example.name.slice(-2) +
							' · ' +
							example.export +
							' · ' +
							example.explanation[language].problem,
						example.name,
					),
			),
		);
		if (!hits.length) results.add(new Option(pick('No matches', 'कुछ नहीं मिला'), ''));
		results.value = active;
		present();
	}
	function localize(lang) {
		language = lang;
		root.lang = language;
		en.setAttribute('aria-pressed', String(language === 'en'));
		hi.setAttribute('aria-pressed', String(language === 'hi'));
		for (const update of labels) update();
		query.placeholder = pick('2 + x = 4, velocity, 39', '2 + x = 4, वेग, ३९');
		filter();
	}
	function locate() {
		const link = /^#(example-(?:0[1-9]|[1-6]\d|70))(-hi)?$/.exec(location.hash);
		if (link) {
			query.value = '';
			active = link[1];
			source = '';
		}
		if (link || location.hash === '#hindi') localize(link && !link[2] ? 'en' : 'hi');
		else if (!hits.length) localize('en');
	}
	query.addEventListener('input', filter);
	results.addEventListener('change', () => {
		active = results.value;
		source = '';
		present();
	});
	window.addEventListener('hashchange', locate);
	window.addEventListener('pagehide', clearDownload);
	window.addEventListener('pageshow', (e) => {
		if (e.persisted) present();
	});
	locate();
}

const notice = document.getElementById('examples-load');
try {
	const content = document.createElement('div');
	mount(content, await catalog());
	notice.replaceWith(content);
} catch {
	notice.textContent = 'Use the topic links below. नीचे दिए विषयों के लिंक खोलें।';
}
