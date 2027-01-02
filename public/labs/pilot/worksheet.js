import {
	archive,
	digest,
	exercises,
	handoffProblem,
	hashFile,
	match,
	readManifest,
	report,
	requiresSetup,
	results,
	reviewProblem,
	target,
} from './record.js';

const root = document.createElement('div');
const hi =
	location.hash === '#hindi' ||
	(location.hash !== '#english' && navigator.language.startsWith('hi'));
const tr = (en, hindi) => (hi ? hindi : en);
root.lang = hi ? 'hi' : 'en';
const make = (parent, tag, content, cls) => {
	const e = document.createElement(tag);
	if (content) e.textContent = content;
	if (cls) e.className = cls;
	parent.append(e);
	return e;
};
const button = (parent, label, action, cls) => {
	const e = make(parent, 'button', label, cls);
	e.type = 'button';
	e.onclick = action;
	return e;
};
const labels = {
	'not run': tr('Not run', 'नहीं चलाया'),
	fail: tr('Failed', 'विफल'),
	blocked: tr('Blocked', 'रुका हुआ'),
	pass: tr('Passed', 'सफल'),
	incomplete: tr('Enter an i32', 'i32 भरें'),
};
const select = (parent, label, options) => {
	const s = make(parent, 'select');
	s.setAttribute('aria-label', label);
	for (const [key, value] of Object.entries(options)) s.add(new Option(value, key));
	return s;
};

const top = make(root, 'div', '', 'pilot-top');
make(top, 'strong', tr('Local worksheet', 'स्थानीय रिपोर्ट'));
make(top, 'span', tr('No upload', 'कोई अपलोड नहीं'));
const language = button(top, hi ? 'English' : 'हिंदी', () => {
	if (
		(hasInput() || entries.some((e) => e.status !== 'not run')) &&
		!window.confirm(
			tr(
				'Switching language clears this draft. Continue?',
				'भाषा बदलने पर रिपोर्ट मिट जाएगी। आगे बढ़ें?',
			),
		)
	)
		return;
	location.hash = hi ? 'english' : 'hindi';
	location.reload();
});
language.lang = hi ? 'en' : 'hi';
const host = select(top, tr('Host', 'सिस्टम'), { linux: 'Linux x64', windows: 'Windows x64' });
const checks = [
	['', ''],
	['', ''],
];
const source = { target: '', sourceCommit: '', sourceTree: '' };
const hasInput = () => checks.some((c) => c.some(Boolean)) || Object.values(source).some(Boolean);
const entries = exercises.map(() => ({ status: 'not run', value: '' }));
const checkViews = [];
const cards = [];
let pending = false;
const handoff = make(root, 'div', '', 'pilot-checks');
make(handoff, 'h3', tr('1. Check this build', '1. इस बिल्ड की जाँच करें'));
make(
	handoff,
	'p',
	tr(
		'Copy all five values from the reviewer before choosing files. Use the outer setup revision, separate from the compiler and your checkout.',
		'फ़ाइलें चुनने से पहले समीक्षक की पाँचों वैल्यू भरें। सेटअप के कमिट और ट्री को कंपाइलर या अपने चेकआउट से अलग रखें।',
	),
);

const review = make(handoff, 'fieldset');
make(review, 'legend', tr('Reviewed setup details', 'समीक्षक से मिली जानकारी'));
const reviewNote = make(review, 'p');
reviewNote.id = 'pilot-review-note';
reviewNote.setAttribute('role', 'status');
function reviewedInput(label, placeholder, onInput) {
	const supplied = make(review, 'label', label);
	const field = make(supplied, 'input');
	field.type = 'text';
	field.placeholder = placeholder;
	field.spellcheck = false;
	field.autocomplete = 'off';
	field.maxLength = 128;
	field.setAttribute('aria-describedby', reviewNote.id);
	field.oninput = () => {
		clearFiles();
		onInput(field.value.trim());
		update();
	};
	return field;
}
const details = {};
for (const key of Object.keys(source)) {
	details[key] = reviewedInput(
		key,
		key === 'target' ? target(host.value) : tr('40 lowercase hex digits', '40 अक्षर (0–9 और a–f)'),
		(value) => {
			source[key] = value;
		},
	);
}
function clearFiles() {
	delete source.manifest;
	for (const [i, v] of checkViews.entries()) {
		checks[i][1] = '';
		v.file.value = '';
	}
}
function createCheck(index) {
	const block = make(handoff, 'fieldset');
	const label = make(
		block,
		'legend',
		index ? tr('Setup manifest', 'सेटअप की जानकारी') : tr('Unopened archive', 'बंद पैकेज'),
	);
	const name = make(block, 'code');
	const field = reviewedInput(
		index ? 'setup.json SHA-256' : tr('Archive SHA-256', 'पैकेज SHA-256'),
		tr('64 hexadecimal characters', '64 हेक्स अंक'),
		(value) => {
			checks[index][0] = value;
		},
	);
	const file = make(block, 'input');
	file.type = 'file';
	file.setAttribute('aria-label', tr('Choose ', 'चुनें · ') + label.textContent);
	const id = 'pilot-note-' + index;
	file.setAttribute('aria-describedby', id);
	const note = make(block, 'p');
	note.id = id;
	note.setAttribute('role', 'status');
	const computed = make(block, 'code');
	file.onchange = async () => {
		const chosen = file.files[0];
		delete source.manifest;
		if (index === 0) {
			checks[1][1] = '';
			checkViews[1].file.value = '';
		}
		checks[index][1] = '';
		if (!chosen) {
			update();
			return;
		}
		pending = true;
		update();
		note.textContent = tr('Reading locally…', 'फ़ाइल पढ़ रहे हैं…');
		let problem = false;
		try {
			if (index === 0) checks[0][1] = await hashFile(chosen, archive(host.value));
			else {
				source.manifest = await readManifest(chosen, checks[1][0]);
				checks[1][1] = source.manifest.digest;
			}
		} catch {
			problem = true;
		} finally {
			pending = false;
			update();
		}
		if (problem)
			note.textContent = tr(
				'Check the exact name. Use a file up to 192 MiB (256 KiB for setup.json) and a browser with Web Crypto.',
				'फ़ाइल का नाम जाँचें। पैकेज 192 MiB और setup.json 256 KiB तक हो। Web Crypto वाला ब्राउज़र इस्तेमाल करें।',
			);
	};
	return { block, field, file, name, note, computed };
}
checkViews.push(createCheck(0), createCheck(1));
function clearEntry(index) {
	entries[index] = { status: 'not run', value: '' };
	cards[index].choice.value = 'not run';
	cards[index].value.value = '';
}

function confirmInstallChange() {
	const later = entries.flatMap((entry, i) =>
		i > 0 && requiresSetup(exercises[i][0]) && entry.status !== 'not run' ? [i] : [],
	);
	if (!later.length) return true;
	if (
		!window.confirm(
			tr(
				'Changing the installation result clears later setup checks. Save a draft first if needed. Continue?',
				'इंस्टॉल का नतीजा बदलने पर उसके बाद की सेटअप जाँचें मिट जाएँगी। ज़रूरत हो तो पहले रिपोर्ट सहेजें। आगे बढ़ें?',
			),
		)
	)
		return false;
	later.forEach(clearEntry);
	return true;
}

const panels = {};
for (const [key, title] of [
	['setup', tr('2. Setup and editor', '2. सेटअप और एडिटर')],
	['extra', tr('Separate M3 check', 'M3 की अलग जाँच')],
	['linux', tr('Optional Linux checkout run', 'अलग सोर्स से वैकल्पिक Linux जाँच')],
	['checkout', tr('3. Checkout comparison only', '3. सोर्स से अलग तुलना')],
]) {
	const panel = make(root, 'details');
	const summary = make(panel, 'summary', title);
	const count = make(summary, 'small');

	const info = make(
		panel,
		'p',
		!requiresSetup(key)
			? tr(
					'Use a separate source checkout. These results stay outside the setup count.',
					'अलग सोर्स चेकआउट इस्तेमाल करें। ये नतीजे सेटअप में नहीं गिने जाएँगे।',
				)
			: tr(
					'Verify both files, then confirm installation and version 0.2.3 to unlock the exercises.',
					'दोनों फ़ाइलें जाँचें। फिर इंस्टॉल और संस्करण 0.2.3 की पुष्टि करें। इसके बाद अभ्यास खुलेंगे।',
				),
	);
	panels[key] = { panel, count, info };
	const fields = make(panel, 'div');
	exercises.forEach(([lane, en, hindi, expected], i) => {
		if (lane !== key) return;
		const numeric = expected !== undefined;
		const title = hi && hindi ? hindi : en;
		const card = make(fields, 'div', '', 'pilot-row');
		const prompt = make(card, 'div');
		make(prompt, 'strong', title);
		if (numeric) make(prompt, 'span', tr('Expected', 'अपेक्षित') + ' · i32 ' + expected);
		const data = make(card, 'div', '', 'pilot-values');
		const choice = select(data, title, {
			'not run': labels['not run'],
			observed:
				i === 0
					? tr('Installed and verified zryna 0.2.3', 'इंस्टॉल करके zryna 0.2.3 की पुष्टि की')
					: numeric
						? tr('Enter result', 'उत्तर भरें')
						: tr('Checked and passed', 'जाँच सफल'),
			fail: labels.fail,
			blocked: labels.blocked,
		});
		const value = make(data, 'input');
		value.type = 'text';
		value.autocomplete = 'off';
		value.maxLength = 15;
		value.placeholder = 'i32';
		value.setAttribute('aria-label', title + tr(' actual integer', ' वास्तविक पूर्णांक'));
		const message = make(data, 'span');
		message.setAttribute('role', 'status');
		choice.onchange = () => {
			if (i === 0 && choice.value !== 'observed' && !confirmInstallChange()) {
				choice.value = entries[i].status;
				return;
			}
			entries[i].status = choice.value;
			value.value = entries[i].value = '';
			update();
			if (!value.hidden) value.focus();
		};
		value.oninput = () => {
			entries[i].value = value.value;
			update();
		};
		cards[i] = { card, choice, value, message, numeric };
	});
}

const foot = make(root, 'div', '', 'pilot-actions');
const feedback = make(foot, 'p');
feedback.setAttribute('role', 'status');
const save = button(
	foot,
	tr('Save private draft', 'रिपोर्ट सहेजें'),
	() => {
		const blob = new Blob([report(host.value, checks, entries, source)], {
			type: 'text/markdown;charset=utf-8',
		});
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = 'zryna-pilot-' + host.value + '.md';
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 30000);
	},
	'pilot-save',
);
const reset = button(foot, tr('Start over', 'फिर से शुरू करें'), () => {
	if (
		!window.confirm(
			tr('Clear this draft and all file selections?', 'सभी नतीजे और चुनी हुई फ़ाइलें हटाएँ?'),
		)
	)
		return;
	clearFiles();
	for (const [key, field] of Object.entries(details)) source[key] = field.value = '';
	for (const v of checkViews) v.field.value = '';
	for (const pair of checks) pair.fill('');
	cards.forEach((_, i) => clearEntry(i));
	for (const { panel } of Object.values(panels)) panel.open = false;
	update();
	host.focus();
});
function hint(index, states, problem, missing) {
	if (missing) return tr('Complete the reviewed details first.', 'पहले समीक्षक की जानकारी भरें।');
	if (states[index] === 'mismatch')
		return tr('Stop. The digests differ.', 'रुकें। दोनों वैल्यू अलग हैं।');
	if (states[index] === 'match')
		return index
			? problem
				? tr('Stop. Check ', 'रुकें। जाँचें · ') + problem
				: tr(
						'Setup details and both digests match. Follow the guide.',
						'सेटअप की जानकारी और दोनों वैल्यू मेल खाती हैं। गाइड देखें।',
					)
			: tr('Archive matches. Extract to a new folder.', 'पैकेज मेल खाता है। नए फ़ोल्डर में खोलें।');
	if (index && states[0] !== 'match') return tr('Match the archive first.', 'पहले पैकेज मिलाएँ।');
	return tr('Choose the named file.', 'ऊपर दी गई फ़ाइल चुनें।');
}
function update() {
	const changed = entries.some((e) => e.status !== 'not run');
	const hasSetup = entries.some((e, i) => e.status !== 'not run' && requiresSetup(exercises[i][0]));
	const states = checks.map((c) => match(...c));
	const missing = reviewProblem(host.value, checks, source);
	const problem = handoffProblem(host.value, checks, source);
	const ok = !problem;
	host.disabled = pending || changed || hasInput();
	review.disabled = pending || hasSetup;
	details.target.placeholder = target(host.value);
	reviewNote.textContent = missing
		? tr('Enter or correct ', 'यह जानकारी भरें या ठीक करें · ') + missing
		: tr(
				'Both hashes are calculated in this browser. Your files stay on this device.',
				'ब्राउज़र दोनों हैश यहीं निकालेगा। आपकी फ़ाइलें इसी डिवाइस पर रहेंगी।',
			);
	for (const [key, field] of Object.entries(details))
		field.setAttribute('aria-invalid', String(Boolean(field.value && missing === key)));
	language.disabled = save.disabled = reset.disabled = pending;
	for (const [i, v] of checkViews.entries()) {
		const [expected, actual] = checks[i];
		v.block.disabled =
			pending || hasSetup || Boolean(missing) || (i === 1 && states[0] !== 'match');
		v.name.textContent = i ? 'setup.json' : archive(host.value);
		v.field.setAttribute('aria-invalid', String(Boolean(expected && !digest(expected))));
		v.file.disabled = !digest(expected);
		v.computed.textContent = actual;
		v.computed.hidden = !actual;
		v.note.dataset.result = i === 1 && states[i] === 'match' && problem ? 'mismatch' : states[i];
		v.note.textContent = hint(i, states, problem, missing);
	}
	const rows = results(host.value, checks, entries, source);
	for (const [key, { panel, count, info }] of Object.entries(panels)) {
		const group = rows.filter((row) => row.lane === key);
		panel.hidden = !group.length;
		info.hidden = requiresSetup(key) && !group.some((row) => row.locked);
		count.textContent =
			group.filter((r) => r.status === 'pass').length + '/' + group.length + ' ' + labels.pass;
	}
	for (const [i, { card, choice, value, message, numeric }] of cards.entries()) {
		const lane = exercises[i][0];
		if (lane === 'linux' && host.value !== 'linux') continue;
		const { locked } = rows[i];
		choice.disabled = locked;
		value.hidden = locked || !numeric || choice.value !== 'observed';
		const state = rows[i].status;
		message.textContent = !locked && choice.value === 'observed' ? labels[state] : '';
		card.dataset.result = state;
	}
	const failed = rows.filter((r) => r.status === 'fail').length;
	feedback.textContent =
		(ok
			? tr('Setup identity and files match.', 'सेटअप की पहचान और फ़ाइलें मेल खाती हैं।')
			: tr('Setup blocked. Check ', 'सेटअप रुका है। जाँचें · ') + problem + '.') +
		' ' +
		(failed ? labels.fail + ' · ' + failed + '. ' : '') +
		tr('Save before changing host or files.', 'सिस्टम या फ़ाइल बदलने से पहले सहेजें।');
}
host.onchange = update;
update();
document.getElementById('pilot-load').replaceWith(root);
