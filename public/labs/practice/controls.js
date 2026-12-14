import { book } from './book.js';
import { topics, topic, question } from './questions.js';
import { instruction, compareRun, predict } from './results.js';
import { labels } from './labels.js';

function add(parent, tag, cls) {
	const node = document.createElement(tag);
	if (cls) node.className = 'pe-' + cls;
	parent.append(node);
	return node;
}

export function mountPractice(root, initial) {
	const { cases, sources } = book;
	const links = [];
	let lang = initial;
	let words;
	const text = (parent, tag, key, cls) => {
		const el = add(parent, tag, cls);
		links.push([el, key]);
		return el;
	};
	function button(parent, key, action, cls) {
		const el = text(parent, 'button', key, cls);
		el.type = 'button';
		el.id = 'pe-' + key;
		el.addEventListener('click', action);
		return el;
	}
	function field(parent, tag, key) {
		const group = add(parent, 'div');
		const label = text(group, 'label', key);
		const ctrl = add(group, tag);
		label.htmlFor = ctrl.id = 'pe-' + key;
		return ctrl;
	}
	function status(parent) {
		const out = add(parent, 'div', 'status');
		out.setAttribute('role', 'status');
		return out;
	}
	const answered = new Set(),
		matched = new Set(),
		attempts = new Map();
	let index = 0,
		grade = '',
		feedback = '';
	const heading = add(root, 'div', 'row');
	text(heading, 'strong', 'title', 'title');
	const change = button(heading, 'language', () => {
		lang = lang === 'hi' ? 'en' : 'hi';
		translate();
	});
	const selectors = add(root, 'div', 'filters');
	const group = field(selectors, 'select', 'topic');
	const choice = field(selectors, 'select', 'case');
	const pager = add(selectors, 'div', 'buttons');
	const prev = button(pager, 'prev', () => choose(index - 1));
	const next = button(pager, 'next', () => choose(index + 1));
	const grid = add(root, 'div', 'grid');
	const left = add(grid, 'div', 'problem');
	const prompt = add(left, 'div');
	prompt.setAttribute('aria-live', 'polite');
	prompt.setAttribute('aria-atomic', 'true');
	const count = add(prompt, 'div', 'count');
	const equation = add(prompt, 'strong', 'equation');
	const ask = add(prompt, 'p');
	const form = add(left, 'div', 'pair');
	const guess = field(form, 'input', 'guess');
	guess.autocomplete = 'off';
	guess.spellcheck = false;
	guess.maxLength = 30;
	button(form, 'solve', solve, 'primary');
	const hint = add(left, 'small');
	hint.id = 'pe-hint';
	guess.setAttribute('aria-describedby', hint.id);
	const answer = status(left);
	const explanation = add(left, 'details');
	text(explanation, 'summary', 'explain');
	const correct = add(explanation, 'strong', 'title');
	const reason = add(explanation, 'p');
	const source = add(left, 'details');
	text(source, 'summary', 'source');
	const call = add(source, 'code');
	const file = field(source, 'select', 'module');
	const code = add(source, 'pre');
	code.tabIndex = 0;
	const right = add(grid, 'div', 'local');
	text(right, 'strong', 'test', 'title');
	text(right, 'p', 'intro');
	const actions = add(right, 'div', 'pair');
	const target = field(actions, 'select', 'target');
	target.add(new Option('JavaScript', 'javascript'));
	target.add(new Option('WebAssembly', 'webassembly'));
	target.add(new Option('', 'all'));
	button(actions, 'fresh', () => {
		attempts.set(key(), attempt() + 1);
		updateCommand();
		report.textContent = words.name + ' · ' + command().stem;
	});
	const line = add(right, 'pre', 'line');
	line.tabIndex = 0;
	const copyRow = add(right, 'div', 'buttons');
	const copy = button(copyRow, 'copy', copyCommand, 'primary');
	const report = status(copyRow);
	const result = field(right, 'textarea', 'result');
	result.rows = 3;
	result.autocomplete = 'off';
	result.spellcheck = false;
	const checks = add(right, 'div', 'buttons');
	button(checks, 'check', inspect);
	button(checks, 'clear', () => {
		clear();
		result.focus();
	});
	const verdict = status(right);
	text(right, 'small', 'notice');
	const progress = add(root, 'div', 'progress');

	const current = () => cases[index];
	const key = () => index + '-' + target.value;
	const attempt = () => attempts.get(key()) ?? 1;
	const command = () => instruction(current(), target.value, attempt());
	const topicName = (n) => topics[n][lang === 'hi' ? 1 : 0];
	const value = () => current().expected.type + ' ' + current().expected.value;

	function translate() {
		words = labels(lang);
		root.lang = lang;
		for (const [el, k] of links) el.textContent = words[k];
		change.lang = lang === 'hi' ? 'en' : 'hi';
		group.replaceChildren(
			...topics.map((_, n) => new Option(n + 1 + ' · ' + topicName(n), String(n))),
		);
		target.options[2].text = words.all;
		report.textContent = '';
		render();
	}
	function render() {
		const row = current();
		group.value = String(topic(row));
		choice.replaceChildren();
		cases.forEach((c, n) => {
			if (topic(c) === topic(row))
				choice.add(new Option(c.name.slice(-2) + ' · ' + c.export, String(n)));
		});
		choice.value = String(index);
		prev.disabled = index === 0;
		next.disabled = index === cases.length - 1;
		count.textContent = row.name.slice(-2) + ' / ' + cases.length + ' · ' + topicName(topic(row));
		const [problem, questionText, why] = question(row, lang);
		equation.textContent = problem;
		ask.textContent = questionText;
		hint.textContent = row.expected.type === 'bool' ? words.boolean : words.integer;
		correct.textContent = value();
		reason.textContent = why;
		call.textContent = row.export + '(' + row.args.join(', ') + ')';
		showResults();
	}
	function showResults() {
		answer.textContent = words[grade] ?? '';
		answer.dataset.pass = String(grade === 'right');
		verdict.textContent =
			feedback === 'match' ? words.match + ' ' + value() : (words[feedback] ?? '');
		verdict.dataset.pass = String(feedback === 'match');
		progress.textContent =
			words.session +
			' · ' +
			answered.size +
			'/' +
			cases.length +
			' ' +
			words.scored +
			' · ' +
			matched.size +
			'/' +
			cases.length +
			' ' +
			words.compared;
	}
	function clear() {
		result.value = '';
		feedback = '';
		showResults();
	}
	function updateCommand() {
		report.textContent = '';
		line.textContent = command().command;
		clear();
	}
	function read() {
		code.textContent = sources[file.value];
	}
	function choose(n) {
		if (!Number.isInteger(n) || !cases[n]) return;
		index = n;
		const row = current();
		grade = '';
		feedback = '';
		guess.value = '';
		explanation.open = false;
		source.open = false;
		const prefix = row.project + '/';
		file.replaceChildren();
		for (const path of Object.keys(sources)) {
			if (path.startsWith(prefix)) file.add(new Option(path.slice(prefix.length), path));
		}
		file.value = prefix + row.entry;
		read();
		render();
		updateCommand();
	}
	function solve() {
		grade = predict(current(), guess.value);
		if (grade === 'right') answered.add(index);
		showResults();
	}
	function inspect() {
		feedback = compareRun(current(), target.value, attempt(), result.value);
		if (feedback === 'match') matched.add(index);
		showResults();
	}
	async function copyCommand() {
		const chosen = line.textContent;
		copy.disabled = true;
		try {
			await navigator.clipboard.writeText(chosen);
			if (chosen === line.textContent) report.textContent = words.copied;
		} catch {
			if (chosen === line.textContent) report.textContent = words.manual;
		} finally {
			copy.disabled = false;
		}
	}
	group.addEventListener('change', () =>
		choose(cases.findIndex((r) => topic(r) === Number(group.value))),
	);
	choice.addEventListener('change', () => choose(Number(choice.value)));
	file.addEventListener('change', read);
	target.addEventListener('change', updateCommand);
	guess.addEventListener('input', () => {
		grade = '';
		showResults();
	});
	guess.addEventListener('keydown', (e) => {
		if (e.key === 'Enter' && !e.isComposing) {
			e.preventDefault();
			solve();
		}
	});
	result.addEventListener('input', () => {
		feedback = '';
		showResults();
	});
	translate();
	choose(0);
}
