import { commands, prepareProject, sourceBytes, starter } from './project.js';

const prompts = {
	en: {
		heading: 'Write a Zryna program',
		language: 'हिंदी',
		size: 'bytes',
		hint: 'The starter solves 2 + x = 4. The command below calls missing(2, 4).',
		download: 'Download my project',
		reset: 'Restore the example',
		undo: 'Bring back my edit',
		privacy:
			'This page packages the text locally. Review the source before running it on your computer.',
		empty: 'Write some source first.',
		encoding: 'Remove the byte order mark, null, direction controls or unmatched surrogate.',
		long: 'Use at most 1,024 UTF-8 bytes including the final line break.',
		unavailable: 'The browser could not prepare the ZIP. Try the two complete projects below.',
		run: 'Run it on your computer',
		steps:
			'Extract first-sum.zip into an empty directory. From the directory containing first-sum, use Zryna 0.2.3 in Bash or PowerShell. Run one command at a time.',
		expect: 'The unchanged example returns the i32 value 2. Use a fresh --name for another run.',
		copy: 'Copy',
		copied: 'Copied',
		manual: 'Select and copy the command.',
		step: 'Command',
		digest: 'SHA-256 of the source',
	},
	hi: {
		heading: 'अपना प्रोग्राम लिखें',
		language: 'English',
		size: 'बाइट',
		hint: 'इस उदाहरण में 2 + x = 4 का हल निकलता है। नीचे की कमांड missing(2, 4) चलाती है।',
		download: 'मेरा प्रोजेक्ट डाउनलोड करें',
		reset: 'मूल उदाहरण वापस लाएँ',
		undo: 'मेरा बदलाव वापस लाएँ',
		privacy: 'यह पेज इसी डिवाइस पर फ़ाइल बनाता है। अपने कंप्यूटर पर चलाने से पहले कोड पढ़ लें।',
		empty: 'पहले थोड़ा कोड लिखें।',
		encoding: 'फ़ाइल से BOM, नल, दिशा बदलने वाले छिपे चिह्न या अधूरा यूनिकोड हटाएँ।',
		long: 'आखिरी नई पंक्ति समेत अधिकतम 1,024 UTF-8 बाइट लिखें।',
		unavailable: 'ब्राउज़र में ZIP नहीं बन सका। नीचे दिए दो तैयार प्रोजेक्ट इस्तेमाल करें।',
		run: 'कंप्यूटर पर चलाएँ',
		steps:
			'खाली फ़ोल्डर में first-sum.zip खोलें। जिस जगह first-sum फ़ोल्डर दिखता है, वहाँ Zryna 0.2.3 को Bash या PowerShell में चलाएँ। एक बार में एक कमांड दें।',
		expect: 'मूल उदाहरण का उत्तर i32 में 2 है। दोबारा चलाते समय --name का मान बदलें।',
		copy: 'कॉपी करें',
		copied: 'कॉपी हुई',
		manual: 'कमांड चुनकर कॉपी करें।',
		step: 'कमांड',
		digest: 'सोर्स का SHA-256',
	},
};

export function mountWriter(root, language) {
	const words = [];
	function element(parent, tag, cls, key) {
		const node = document.createElement(tag);
		if (cls) node.className = cls;
		if (key) words.push([node, key]);
		parent.append(node);
		return node;
	}
	function action(parent, key, fn, cls) {
		const button = element(parent, 'button', cls, key);
		button.type = 'button';
		button.addEventListener('click', fn);
		return button;
	}
	const title = element(root, 'div', 'zp-title');
	element(title, 'strong', '', 'heading');
	const toggle = action(
		title,
		'language',
		() => {
			language = language === 'hi' ? 'en' : 'hi';
			translate();
		},
		'zp-lang',
	);
	const hint = element(root, 'p', 'zp-hint', 'hint');
	hint.id = 'writer-hint';
	const panel = element(root, 'div', 'zp-file');
	const toolbar = element(panel, 'div', 'zp-meta');
	const file = element(toolbar, 'label');
	file.htmlFor = 'writer-source';
	file.textContent = 'src/main.zry';
	const counter = element(toolbar, 'span');
	const editor = element(panel, 'textarea');
	editor.id = 'writer-source';
	editor.dir = 'ltr';
	editor.lang = 'en';
	editor.value = starter;
	editor.rows = 7;
	editor.spellcheck = false;
	editor.autocomplete = 'off';
	editor.setAttribute('autocapitalize', 'off');
	editor.setAttribute('autocorrect', 'off');
	editor.setAttribute('aria-describedby', 'writer-hint writer-status');
	let previous;
	editor.addEventListener('input', () => {
		previous = undefined;
		refresh();
	});
	const actions = element(root, 'div', 'zp-actions');
	const save = element(actions, 'a', 'zp-download', 'download');
	save.download = 'first-sum.zip';
	const reset = action(
		actions,
		'reset',
		() => {
			if (previous !== undefined) {
				editor.value = previous;
				previous = undefined;
			} else {
				previous = editor.value;
				editor.value = starter;
			}
			refresh();
			editor.focus();
		},
		'zp-reset',
	);
	const status = element(root, 'p', 'zp-status');
	status.id = 'writer-status';
	status.setAttribute('role', 'status');
	element(root, 'p', 'zp-quiet', 'privacy');
	const detail = element(root, 'details', 'zp-fingerprint');
	element(detail, 'summary', '', 'digest');
	const digest = element(detail, 'code');
	element(root, 'strong', 'zp-run', 'run');
	element(root, 'p', 'zp-hint', 'steps');
	const buttons = commands.map((text, index) => {
		const step = element(root, 'div', 'zp-step');
		const label = element(step, 'div', 'zp-meta');
		const number = element(label, 'span');
		const copy = action(label, 'copy', async () => {
			const locale = language;
			try {
				await navigator.clipboard.writeText(text);
				if (language === locale) copy.textContent = prompts[language].copied;
			} catch {
				if (language === locale) copy.textContent = prompts[language].manual;
			}
		});
		const command = element(step, 'code');
		for (const word of text.split(' ')) {
			if (command.firstChild) command.append(' ');
			element(command, 'span').textContent = word;
		}
		command.dir = 'ltr';
		return { number, copy, index };
	});
	element(root, 'p', 'zp-quiet', 'expect');

	let objectUrl,
		draft = 0;
	function release() {
		save.removeAttribute('href');
		save.setAttribute('aria-disabled', 'true');
		detail.hidden = true;
		digest.textContent = '';
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		objectUrl = undefined;
	}
	async function refresh() {
		const version = ++draft;
		const copy = prompts[language];
		release();
		const input = editor.value;
		const { problem, size } = sourceBytes(input);
		counter.textContent = (size ?? 0) + ' / 1024 ' + copy.size;
		reset.disabled = input === starter && previous === undefined;
		reset.textContent = previous === undefined ? copy.reset : copy.undo;
		editor.setAttribute('aria-invalid', String(Boolean(problem)));
		status.textContent = problem ? copy[problem] : '';
		if (problem) return;
		try {
			const { archive, sha256 } = await prepareProject(input);
			if (draft !== version) return;
			objectUrl = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
			digest.textContent = sha256;
			detail.hidden = false;
			save.href = objectUrl;
			save.removeAttribute('aria-disabled');
		} catch {
			if (draft === version) status.textContent = copy.unavailable;
		}
	}
	function translate() {
		root.lang = language;
		const copy = prompts[language];
		for (const [node, key] of words) node.textContent = copy[key];
		toggle.lang = language === 'hi' ? 'en' : 'hi';
		for (const { number, copy: button, index } of buttons) {
			number.textContent = copy.step + ' ' + (index + 1);
			button.setAttribute('aria-label', copy.copy + ' · ' + number.textContent);
		}
		refresh();
	}
	translate();
	window.addEventListener('pagehide', () => {
		++draft;
		release();
	});
	window.addEventListener('pageshow', (e) => {
		if (e.persisted) refresh();
	});
}
