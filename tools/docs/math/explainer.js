// The worked examples call the same verified WebAssembly programs as the batch command.
export function lessonPresentation() {
	function checkResult(condition) {
		if (!condition) throw new Error('The explanation and the program result differ');
	}
	const view = (id) => document.getElementById(id);
	const textOf = (id, value) => {
		view(id).textContent = value;
	};
	const block = (tag, value) => {
		const element = document.createElement(tag);
		element.textContent = value;
		return element;
	};
	const num = (n) => String(n).replace(/^-/, '−');
	const signed = (n) => (n < 0 ? '− ' + num(-n) : '+ ' + num(n));
	const term = (n) => (n < 0 ? '(' + num(n) + ')' : num(n));
	const cm = (n) => num(n / 2) + ' cm';
	const unitAnswer = { addend: '', roots: '', time: ' s', velocity: ' cm/s' };
	const statusLabel = {
		one: 'एक हल',
		two: 'दो हल',
		none: 'कोई हल नहीं',
		all: 'सभी मान',
		value: 'सटीक मान',
	};
	const names = {
		known: 'पहली संख्या',
		total: 'योग',
		a: 'a',
		b: 'b',
		c: 'c',
		x: 'x',
		target: 'लक्ष्य',
		low: 'x का न्यूनतम मान',
		high: 'x का अधिकतम मान',
		initial: 'शुरुआती वेग (cm/s)',
		acceleration: 'त्वरण (cm/s²)',
		seconds: 'समय (s)',
		targetHalfCm: 'लक्ष्य (आधे cm)',
	};
	const examples = [
		'2 में क्या जोड़ें कि 4 मिले?',
		'32-bit सीमा पर क्या होता है?',
		'x की जगह 2 रखें',
		'दो अलग हल',
		'पूर्णांक हल नहीं',
		'एक ही हल दोहराया गया',
		'हर मान सही है',
		'4 सेकंड की यात्रा',
		'16 cm तक पहुँचें',
		'बीच में छूटा हुआ लक्ष्य',
		'शून्य सेकंड पर हर वेग',
		'एक ही जगह दो बार',
		'गाड़ी वहीं रहती है',
	];
	const headings = {
		addend: [
			'जब योग पता हो तो दूसरी संख्या कैसे खोजें?',
			'संख्याएँ बदलकर देखिए। Zryna उत्तर निकालकर उसे वापस जोड़ता है।',
			'missingAddend',
			'पहली संख्या और दोनों संख्याओं का योग भरें।',
			'दोनों मान −2147483648 से 2147483647 तक के पूर्णांक हो सकते हैं।',
		],
		evaluate: [
			'दिए गए x पर क्या मान मिलेगा?',
			'एक ही बहुपद में x बदलें और देखें कि उत्तर कैसे बदलता है।',
			'evaluate',
			'a × x² + b × x + c का मान निकालें।',
			'सभी मान −1000 से 1000 तक के पूर्णांक हैं।',
		],
		roots: [
			'कौन से x लक्ष्य तक पहुँचते हैं?',
			'सीमा के दोनों छोर शामिल हैं। यह अभ्यास उस सीमा के सभी पूर्णांक जाँचता है।',
			'rootCount',
			'a × x² + b × x + c को लक्ष्य के बराबर बनाना है।',
			'a, b, c और दोनों छोर −1000 से 1000 तक रखें। लक्ष्य कोई भी signed i32 हो सकता है।',
		],
		position: [
			'गाड़ी कहाँ पहुँचेगी?',
			'गाड़ी शून्य से शुरू होती है। हर पूरे सेकंड के बाद वेग और स्थिति की गणना होती है।',
			'halfCentimeters',
			'धनात्मक वेग दाईं दिशा और ऋणात्मक वेग बाईं दिशा बताता है। त्वरण स्थिर है।',
			'वेग −100 से 100, त्वरण −10 से 10 और समय 0 से 60 तक पूर्णांक में भरें।',
		],
		velocity: [
			'शुरुआत में कितना वेग चाहिए?',
			'समय और लक्ष्य चुनें। प्रोग्राम −100 से 100 cm/s तक वेग जाँचता है।',
			'initialVelocity',
			'लक्ष्य आधे सेंटीमीटर में लिखें। 16 cm के लिए 32 लिखें।',
			'त्वरण −10 से 10, समय 0 से 60 और लक्ष्य signed i32 में रखें। सभी इनपुट पूर्णांक हैं।',
		],
		time: [
			'गाड़ी कब वहाँ पहुँचेगी?',
			'0 से 60 सेकंड के बीच हर पूरे सेकंड पर स्थिति जाँचें। गाड़ी मुड़ सकती है, इसलिए एक ही जगह पर दो बार पहुँच सकती है।',
			'firstRoot + lastRoot',
			'लक्ष्य आधे सेंटीमीटर में लिखें। −3 cm के लिए −6 लिखें।',
			'शुरुआती वेग −100 से 100, त्वरण −10 से 10 और लक्ष्य signed i32 में रखें।',
		],
	};
	const inputHints = {
		length: 'सवाल 512 ASCII bytes से छोटा या बराबर रखें।',
		syntax: 'JSON, दोहरे उद्धरण और ASCII अक्षर जाँचें।',
		shape: 'एक JSON object दें।',
		duplicate: 'एक key दो बार आई है। उसे एक बार ही लिखें।',
		operation: 'पहचाना हुआ op चुनें। ऊपर छह प्रश्न उपलब्ध हैं।',
		unexpected: 'सवाल में एक अतिरिक्त key है।',
		integer: 'सिर्फ पूर्णांक लिखें। दशमलव बिंदु, घात और −0 मान्य नहीं हैं।',
		missing: 'एक ज़रूरी संख्या छूट गई है।',
		range: 'संख्या दी गई सीमा से बाहर है।',
		order: 'न्यूनतम मान अधिकतम से बड़ा नहीं हो सकता।',
	};
	function polynomialText(q) {
		return num(q.a) + ' × x² ' + signed(q.b) + ' × x ' + signed(q.c);
	}
	function motionText(q, v, t) {
		return '2 × ' + term(v) + ' × ' + t + ' ' + signed(q.acceleration) + ' × ' + t + '²';
	}
	function answerLabel(q, r) {
		if (q.op === 'position') return cm(r.value);
		if (q.op === 'evaluate') return num(r.value);
		const unit = unitAnswer[q.op];
		if (r.status === 'none') return 'इस सीमा में हल नहीं';
		if (r.status === 'all')
			return r.count === 1 ? num(r.interval[0]) + unit : r.count + ' मान सही हैं';
		return r.values.map((n) => num(n) + unit).join(' और ');
	}
	function reasoning(q, r, solve) {
		const lines = [];
		let equation, explain;
		const add = (s) => lines.push(s);
		if (q.op === 'addend') {
			const x = r.values[0];
			equation = num(q.known) + ' + x = ' + num(q.total);
			const raw = q.total - q.known;
			explain = 'योग से पहली संख्या घटाएँ।';
			add('x = ' + num(q.total) + ' − ' + term(q.known) + ' = ' + num(raw));
			if (r.wrapped) {
				add('सावधान, यह साधारण उत्तर i32 के बाहर है। 32 बिट में मान घूमकर ' + num(x) + ' बनता है।');
				add('i32 में जाँच · ' + num(q.known) + ' ' + signed(x) + ' → ' + num(q.total));
			} else {
				add('जाँच · ' + num(q.known) + ' ' + signed(x) + ' = ' + num(q.total));
			}
		} else if (q.op === 'evaluate' || q.op === 'roots') {
			equation = polynomialText(q) + (q.op === 'roots' ? ' = ' + num(q.target) : '');
			const xs = q.op === 'evaluate' ? [q.x] : (r.values ?? [...new Set(r.interval)]);
			explain =
				q.op === 'evaluate'
					? 'x की जगह ' + num(q.x) + ' रखें। पहले गुणा करें, फिर जोड़ें।'
					: 'कुल ' +
						(q.high - q.low + 1) +
						' पूर्णांक जाँचे गए। इनमें से ' +
						r.count +
						' का मान लक्ष्य से मिला।';
			if (r.status === 'none')
				add('दूसरी सीमा या लक्ष्य आज़माएँ। भिन्न और अपरिमेय संख्याएँ इस खोज से बाहर हैं।');
			if (r.status === 'all') add('x के दोनों गुणांक शून्य हैं। इसलिए उत्तर स्थिर है।');
			for (const x of xs) {
				const a = q.a * x * x,
					b = q.b * x;
				const value = q.op === 'evaluate' ? r.value : q.target;
				checkResult(a + b + q.c === value);
				add(
					'x = ' +
						num(x) +
						' पर ' +
						num(a) +
						' ' +
						signed(b) +
						' ' +
						signed(q.c) +
						' = ' +
						num(value),
				);
			}
		} else {
			const v = q.op === 'velocity' ? 'v' : term(q.initial);
			const t = q.op === 'time' ? 't' : q.seconds;
			const target = q.op === 'position' ? r.value : q.targetHalfCm;
			equation =
				'2 × ' + v + ' × ' + t + ' ' + signed(q.acceleration) + ' × ' + t + '² = ' + num(target);
			explain = 'आधे सेंटीमीटर में ' + num(target) + ' का अर्थ ' + cm(target) + ' है।';
			if (r.status === 'none')
				add(
					'पूरे ' +
						(q.op === 'time' ? 'सेकंड' : 'cm/s') +
						' की सीमा में कोई मान ठीक इस जगह नहीं पहुँचता।',
				);
			if (r.status === 'all')
				add(
					q.op === 'time'
						? 'त्वरण और शुरुआती वेग दोनों शून्य हैं। हर समय स्थिति शून्य है।'
						: 'समय शून्य है। उस पल हर शुरुआती वेग पर स्थिति शून्य ही है।',
				);
			for (const x of r.values ?? (q.op === 'position' ? [q.seconds] : [])) {
				const initial = q.op === 'velocity' ? x : q.initial;
				const seconds = q.op === 'time' ? x : q.seconds;
				const got = solve(
					JSON.stringify({ op: 'position', initial, acceleration: q.acceleration, seconds }),
				);
				checkResult(got.ok && got.value === target);
				add(motionText(q, initial, seconds) + ' = ' + num(got.value));
			}
			add('गाड़ी की दिशा बदलने पर स्थिति और कुल तय दूरी अलग हो सकती हैं।');
		}
		return { equation, explain, lines };
	}
	return {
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
	};
}
