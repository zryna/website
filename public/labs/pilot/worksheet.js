import { archive, digest, exercises, hashFile, match, report, results } from './record.js';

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
		(checks.some((c) => c.some(Boolean)) || entries.some((e) => e.status !== 'not run')) &&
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
const entries = exercises.map(() => ({ status: 'not run', value: '' }));
const checkViews = [];
const cards = [];
let pending = false;
const handoff = make(root, 'div', '', 'pilot-checks');
make(handoff, 'h3', tr('1. Match both files', '1. दोनों फ़ाइलें मिलाएँ'));
make(
	handoff,
	'p',
	tr(
		'Use only files from the reviewed handoff. Your browser calculates SHA-256 locally.',
		'सिर्फ़ समीक्षक से मिली फ़ाइलें चुनें। ब्राउज़र यहीं SHA-256 निकालेगा।',
	),
);

function clearManifest() {
	checks[1].fill('');
	checkViews[1].field.value = '';
	checkViews[1].file.value = '';
}
function createCheck(index) {
	const block = make(handoff, 'fieldset');
	const label = make(
		block,
		'legend',
		index ? tr('Setup manifest', 'सेटअप की जानकारी') : tr('Unopened archive', 'बंद पैकेज'),
	);
	const name = make(block, 'code');
	const supplied = make(
		block,
		'label',
		tr('SHA-256 from reviewer', 'समीक्षक से मिली SHA-256 वैल्यू'),
	);
	const field = make(supplied, 'input');
	field.type = 'text';
	field.placeholder = tr('64 hexadecimal characters', '64 हेक्स अंक');
	field.spellcheck = false;
	field.autocomplete = 'off';
	field.maxLength = 128;
	const file = make(block, 'input');
	file.type = 'file';
	file.setAttribute('aria-label', tr('Choose ', 'चुनें · ') + label.textContent);
	const id = 'pilot-note-' + index;
	field.setAttribute('aria-describedby', id);
	file.setAttribute('aria-describedby', id);
	const note = make(block, 'p');
	note.id = id;
	note.setAttribute('role', 'status');
	const computed = make(block, 'code');
	field.oninput = () => {
		if (index === 0) clearManifest();
		checks[index][0] = field.value;
		update();
	};
	file.onchange = async () => {
		if (index === 0) clearManifest();
		const chosen = file.files[0];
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
			checks[index][1] = await hashFile(chosen, index ? 'setup.json' : archive(host.value));
		} catch {
			problem = true;
		} finally {
			pending = false;
			update();
		}
		if (problem)
			note.textContent = tr(
				'Check the exact name. Use a file up to 192 MiB (1 MiB for setup.json) and a browser with Web Crypto.',
				'फ़ाइल का नाम जाँचें। पैकेज 192 MiB और setup.json 1 MiB तक हो। Web Crypto वाला ब्राउज़र इस्तेमाल करें।',
			);
	};
	return { block, field, file, name, note, computed };
}
checkViews.push(createCheck(0), createCheck(1));
const panels = {};
for (const [key, title] of [
	['setup', tr('2. Setup and editor', '2. सेटअप और एडिटर')],
	['extra', tr('Separate M3 check', 'M3 की अलग जाँच')],
	['linux', tr('Optional Linux check', 'वैकल्पिक Linux जाँच')],
	['checkout', tr('3. Checkout comparison only', '3. सोर्स से अलग तुलना')],
]) {
	const panel = make(root, 'details');
	const summary = make(panel, 'summary', title);
	const count = make(summary, 'small');
	panels[key] = { panel, count };
	const info = make(
		panel,
		'p',
		key === 'checkout'
			? tr(
					'Use a separate source checkout. These results stay outside the setup count.',
					'अलग सोर्स चेकआउट इस्तेमाल करें। ये नतीजे सेटअप में नहीं गिने जाएँगे।',
				)
			: tr(
					'Match both files to record setup results.',
					'सेटअप के नतीजे दर्ज करने से पहले दोनों फ़ाइलें मिलाएँ।',
				),
	);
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
			observed: numeric ? tr('Enter result', 'उत्तर भरें') : tr('Checked and passed', 'जाँच सफल'),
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
			entries[i].status = choice.value;
			value.value = entries[i].value = '';
			update();
			if (!value.hidden) value.focus();
		};
		value.oninput = () => {
			entries[i].value = value.value;
			update();
		};
		cards[i] = { card, choice, value, message, numeric, info };
	});
}

const foot = make(root, 'div', '', 'pilot-actions');
const feedback = make(foot, 'p');
feedback.setAttribute('role', 'status');
const save = button(
	foot,
	tr('Save private draft', 'रिपोर्ट सहेजें'),
	() => {
		const blob = new Blob([report(host.value, checks, entries)], {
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
	for (const v of checkViews) {
		v.field.value = '';
		v.file.value = '';
	}
	for (const pair of checks) pair.fill('');
	for (const [i, card] of cards.entries()) {
		entries[i] = { status: 'not run', value: '' };
		card.choice.value = 'not run';
		card.value.value = '';
	}
	for (const { panel } of Object.values(panels)) panel.open = false;
	update();
	host.focus();
});
function hint(index, states, expected) {
	if (states[index] === 'mismatch')
		return tr('Stop. The digests differ.', 'रुकें। दोनों वैल्यू अलग हैं।');
	if (states[index] === 'match')
		return index
			? tr('Both match. Follow the setup guide.', 'दोनों मेल खाते हैं। सेटअप गाइड देखें।')
			: tr('Archive matches. Extract to a new folder.', 'पैकेज मेल खाता है। नए फ़ोल्डर में खोलें।');
	if (index && states[0] !== 'match') return tr('Match the archive first.', 'पहले पैकेज मिलाएँ।');
	if (!expected) return tr('Waiting for a digest.', 'SHA-256 वैल्यू भरें।');
	if (!digest(expected))
		return tr('Enter exactly 64 hexadecimal characters.', 'ठीक 64 हेक्स अंक दर्ज करें।');
	return tr('Choose the named file.', 'ऊपर दी गई फ़ाइल चुनें।');
}
function update() {
	const changed = entries.some((e) => e.status !== 'not run');
	const hasSetup = entries.some((e, i) => e.status !== 'not run' && exercises[i][0] !== 'checkout');
	const states = checks.map((c) => match(...c));
	const ok = states.every((s) => s === 'match');
	host.disabled = pending || changed || checks.some((c) => c.some(Boolean));
	language.disabled = save.disabled = reset.disabled = pending;
	for (const [i, v] of checkViews.entries()) {
		const [expected, actual] = checks[i];
		v.block.disabled = pending || hasSetup || (i === 1 && states[0] !== 'match');
		v.name.textContent = i ? 'setup.json' : archive(host.value);
		v.field.setAttribute('aria-invalid', String(Boolean(expected && !digest(expected))));
		v.file.disabled = !digest(expected);
		v.computed.textContent = actual;
		v.computed.hidden = !actual;
		v.note.dataset.result = states[i];
		v.note.textContent = hint(i, states, expected);
	}
	const rows = results(host.value, checks, entries);
	for (const [key, { panel, count }] of Object.entries(panels)) {
		const group = rows.filter((row) => row.lane === key);
		panel.hidden = !group.length;
		count.textContent =
			group.filter((r) => r.status === 'pass').length + '/' + group.length + ' ' + labels.pass;
	}
	for (const [i, { card, choice, value, message, numeric, info }] of cards.entries()) {
		const lane = exercises[i][0];
		if (lane === 'linux' && host.value !== 'linux') continue;
		const locked = lane !== 'checkout' && !ok;
		choice.disabled = locked;
		info.hidden = lane !== 'checkout' && !locked;
		value.hidden = !numeric || choice.value !== 'observed';
		const state = rows[i].status;
		message.textContent = !locked && choice.value === 'observed' ? labels[state] : '';
		card.dataset.result = state;
	}
	const failed = rows.filter((r) => r.status === 'fail').length;
	feedback.textContent =
		(ok
			? tr('File digests match.', 'दोनों फ़ाइलें मेल खाती हैं।')
			: tr('Setup blocked until both digests match.', 'दोनों वैल्यू मिलने तक सेटअप रुका है।')) +
		' ' +
		(failed ? labels.fail + ' · ' + failed + '. ' : '') +
		tr('Save before changing host or files.', 'सिस्टम या फ़ाइल बदलने से पहले सहेजें।');
}
host.onchange = update;
update();
document.getElementById('pilot-load').replaceWith(root);
