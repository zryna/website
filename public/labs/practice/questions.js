export const topics = [
	['Addition', 'जोड़'],
	['Notebooks and pens', 'कॉपी और पेन'],
	['One unknown', 'एक अज्ञात'],
	['Polynomials', 'बहुपद'],
	['Position', 'गाड़ी की स्थिति'],
	['Starting velocity', 'शुरुआती वेग'],
	['Two readings', 'दो माप'],
	['Two equations', 'दो समीकरण'],
];

export function topic(row) {
	const id = Number(row.name.slice(-2));
	return [3, 9, 25, 32, 38, 44, 55, 70].findIndex((end) => id <= end);
}

function signed(n) {
	return n < 0 ? '− ' + Math.abs(n) : '+ ' + n;
}

export function question(row, lang) {
	const t = (en, hi) => (lang === 'hi' ? hi : en);
	const [a, b, c, d, e, f] = row.args;
	const fn = row.export;
	const value = row.expected.value;
	const part = fn.endsWith('Numerator') ? t('numerator', 'अंश') : t('denominator', 'हर');
	switch (topic(row)) {
		case 0:
			if (fn === 'missingAddend')
				return [
					a + ' + ? = ' + b,
					t('Which number is missing?', 'दूसरी संख्या निकालें।'),
					t(
						'Subtract the known part from the total. Add your answer back to check.',
						'कुल में से पहली संख्या घटाएँ। फिर दोनों को जोड़कर मिलाएँ।',
					),
				];
			return [
				a + ' + ' + b + ' = ' + c + ' ?',
				t('Is the equation true?', 'क्या यह बराबरी सही है?'),
				t('Compare the two sides.', 'दोनों तरफ़ के मान मिलाएँ।') +
					' ' +
					(a + b) +
					(value ? ' = ' : ' ≠ ') +
					c,
			];
		case 1:
			return [
				a + ' × 20   +   ' + b + ' × 10',
				t(
					'Notebooks cost 20 each and pens cost 10. Return −1 for a count outside 0–100.',
					'एक कॉपी 20 और एक पेन 10 का है। कोई गिनती 0 से 100 के बाहर हो तो −1 दें।',
				),
				value === -1
					? t(
							'Check both counts before multiplying. Here −1 is an error code.',
							'दाम निकालने से पहले गिनती जाँचें। यहाँ −1 गलती का संकेत है।',
						)
					: a * 20 + ' + ' + b * 10 + ' = ' + value,
			];
		case 2: {
			const asks = {
				linearStatus: t(
					'Choose 0 for no integer, 1 for one i32, 2 for any i32 or 3 for a solution outside i32.',
					'कोड चुनें। 0 कोई पूर्णांक हल नहीं, 1 एक i32 हल, 2 हर i32 सही, 3 हल i32 से बाहर।',
				),
				linearInput: t('Find the signed integer x.', 'x का पूर्णांक मान निकालें।'),
				matchesInput:
					t(
						'Does this candidate work over the integers?',
						'क्या यह मान पूर्णांक गणना में सही है?',
					) +
					' x = ' +
					d,
			};
			const why = !a
				? t(
						'The left side is constant. Compare it with the right side.',
						'बाईं तरफ़ का मान x से नहीं बदलता। इसे दाईं तरफ़ से मिलाएँ।',
					)
				: fn === 'matchesInput'
					? t('Check without wrapping.', '32-बिट में लपेटे बिना जाँचें।') +
						' ' +
						a +
						' × (' +
						d +
						') ' +
						signed(b) +
						' = ' +
						(BigInt(a) * BigInt(d) + BigInt(b))
					: 'x = ' +
						(c - b) +
						' / (' +
						a +
						'). ' +
						t(
							'Check divisibility, then the range −2147483648 to 2147483647.',
							'पहले देखें कि भाग पूरा लगता है या नहीं। फिर सीमा −2147483648 से 2147483647 जाँचें।',
						);
			return [a + 'x ' + signed(b) + ' = ' + c, asks[fn], why];
		}
		case 3: {
			const poly = a + 'x² ' + signed(b) + 'x ' + signed(c);
			if (fn === 'evaluate')
				return [
					poly,
					t('Evaluate at ', 'इस मान पर गणना करें। ') + 'x = ' + d,
					'(' + a + ' × ' + d + ' ' + signed(b) + ') × ' + d + ' ' + signed(c) + ' = ' + value,
				];
			const asks = {
				rootCount: t(
					'Count distinct integer solutions. Use −1 if the interval is reversed.',
					'अलग पूर्णांक हल गिनें। उलटी सीमा पर −1 दें।',
				),
				firstRoot: t('Find the smallest integer solution.', 'सबसे छोटा पूर्णांक हल निकालें।'),
				lastRoot: t('Find the largest integer solution.', 'सबसे बड़ा पूर्णांक हल निकालें।'),
			};
			return [
				poly + ' = ' + d,
				e + ' ≤ x ≤ ' + f + '. ' + asks[fn],
				e > f
					? t('The lower bound exceeds the upper bound.', 'पहली सीमा आखिरी से बड़ी है।')
					: d < 0
						? t('A square cannot be negative.', 'किसी पूर्णांक का वर्ग ऋणात्मक नहीं होता।')
						: c === 1
							? t('The root 1 is repeated. Count it once.', '1 दो बार मिलता है। उसे एक बार गिनें।')
							: t('Factor the polynomial.', 'गुणनखंड बनाएँ।') + ' (x − 2)(x − 3) = 0',
			];
		}
		case 4:
			return [
				'v₀ = ' + a + ' · a = ' + b + ' · t = ' + c,
				t(
					'Find position in half-centimetres. Use 48001 for |v₀| > 100, |a| > 10 or t outside 0–60 s.',
					'आधे सेमी में स्थिति निकालें। |v₀| > 100, |a| > 10 या t सीमा 0–60 सेकंड से बाहर हो तो 48001 दें।',
				),
				value === 48001
					? t('The starting velocity is outside the model.', 'शुरू का वेग सीमा से बाहर है।')
					: '2v₀t + at² = ' + value + '.   x = ' + value / 2 + t(' cm', ' सेमी'),
			];
		case 5: {
			const reasons = {
				101: t(
					'No integer velocity reaches this reading.',
					'किसी अनुमत पूर्णांक वेग से यह स्थिति नहीं आती।',
				),
				102: t('The time is outside 0–60 seconds.', 'समय 0–60 सेकंड से बाहर है।'),
				103: t(
					'At time zero all starting velocities have position zero.',
					'आरम्भ में हर वेग पर स्थिति शून्य है।',
				),
			};
			return [
				'2x = ' + a + ' · a = ' + b + ' · t = ' + c,
				t(
					'Find an integer velocity in −100…100 cm/s. Use 101 for unreachable, 102 for |a| > 10 or t outside 0–60 s, and 103 for any velocity.',
					'−100 से 100 सेमी/सेकंड में पूर्णांक वेग निकालें। 101 असम्भव, 102 जब |a| > 10 हो या t 0–60 सेकंड से बाहर हो, 103 हर वेग सही।',
				),
				reasons[value] ?? 'v₀ = (2x − at²) / (2t) = ' + value + t(' cm/s', ' सेमी/सेकंड'),
			];
		}
		case 6: {
			const eq = '(' + a + ', ' + b + ')   ·   (' + c + ', ' + d + ')';
			if (fn === 'fitStatus')
				return [
					eq,
					t(
						'Time in 0–20 seconds and position in ±3000 half-centimetres. Use −1 for invalid input, 0 for no model, 1 for one or 2 for several.',
						'सेकंड 0–20 और आधे सेमी ±3000 रखें। −1 गलत इनपुट, 0 असम्भव, 1 एक मॉडल, 2 कई मॉडल।',
					),
					[
						t('A time is out of range.', 'समय सीमा के बाहर है।'),
						t('The same time has two positions.', 'एक ही समय की दो स्थितियाँ हैं।'),
						t(
							'Two distinct positive times give two independent equations.',
							'दो अलग धनात्मक समय दो स्वतंत्र समीकरण देते हैं।',
						),
						t('Only one independent reading remains.', 'सिर्फ़ एक स्वतंत्र माप बचता है।'),
					][value + 1],
				];
			const which = fn.startsWith('velocity')
				? t('velocity (cm/s)', 'वेग (सेमी/सेकंड)')
				: fn.startsWith('acceleration')
					? t('acceleration (cm/s²)', 'त्वरण (सेमी/सेकंड²)')
					: t('position at 3 s (cm)', '3 सेकंड पर स्थिति (सेमी)');
			return [
				eq,
				t(
					'For each (seconds, half-centimetres) pair use 2x = 2v₀t + at². Find the reduced ' +
						part +
						' of the ' +
						which +
						'.',
					'हर जोड़ी में सेकंड और आधे सेमी हैं। 2x = 2v₀t + at² से ' +
						which +
						' का सरल भिन्न में ' +
						part +
						' दें।',
				),
				'2v₀ + a = 3, 4v₀ + 4a = 7.   v₀ = 5/4, a = 1/2, x(3) = 6/1.',
			];
		}
		case 7: {
			const eq = a + 'x ' + signed(b) + 'y = ' + c + '   ·   ' + d + 'x ' + signed(e) + 'y = ' + f;
			if (fn === 'systemStatus')
				return [
					eq,
					t(
						'Use −1 for input outside ±32767, 0 for no pair, 1 for one pair, 2 for a line and 3 for all pairs.',
						'सभी इनपुट ±32767 तक हों। −1 गलत इनपुट, 0 कोई जोड़ी नहीं, 1 एक जोड़ी, 2 एक रेखा और 3 हर जोड़ी सही।',
					),
					[
						t('Check the input range first.', 'पहले इनपुट की सीमा जाँचें।'),
						t('The two conditions cannot both hold.', 'दोनों शर्तें एक साथ पूरी नहीं हो सकतीं।'),
						t('The determinant is nonzero.', 'निर्धारक शून्य नहीं है।'),
						t('The two rows give the same line.', 'दोनों पंक्तियाँ एक ही रेखा देती हैं।'),
						t('Both rows reduce to 0 = 0.', 'दोनों तरफ़ 0 = 0 मिलता है।'),
					][value + 1],
				];
			return [
				eq,
				t(
					'Give the reduced ' + part + ' of ' + fn[0] + '.',
					fn[0] + ' के सरल भिन्न का ' + part + ' बताइए।',
				),
				t('Eliminate one variable first.', 'पहले एक चर हटाएँ।') +
					' ' +
					(c === 50 ? 'x = 20/1, y = 10/1.' : 'x = 5/4, y = 1/2.'),
			];
		}
		default:
			throw new Error('Unknown exercise');
	}
}
