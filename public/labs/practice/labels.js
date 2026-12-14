const strings = {
	title: ['Predict a result', 'पहले उत्तर सोचें'],
	language: ['हिंदी', 'English'],
	topic: ['Topic', 'विषय'],
	case: ['Exercise', 'सवाल'],
	prev: ['← Back', '← पिछला'],
	next: ['Next →', 'अगला →'],
	guess: ['Your answer', 'आपका उत्तर'],
	solve: ['Check', 'जाँचें'],
	right: ['Correct. Now try the command.', 'सही उत्तर। अब कमांड चलाकर देखें।'],
	again: ['Try another answer or open the explanation.', 'फिर कोशिश करें या तरीका देखें।'],
	integer: ['Enter an integer using 0–9 or ०–९.', 'हिंदी या अंग्रेज़ी में पूर्णांक लिखें।'],
	boolean: ['Enter true or false.', 'true या false लिखें।'],
	explain: ['Show the method and answer', 'तरीका और नतीजा देखें'],
	source: ['Read the program', 'प्रोग्राम पढ़ें'],
	module: ['Source file', 'सोर्स फ़ाइल'],
	test: ['Compare a local run', 'अपने कंप्यूटर पर जाँचें'],
	intro: [
		'Use Zryna 0.2.3 in the folder containing both projects. See the setup instructions first.',
		'जिस फ़ोल्डर में दोनों प्रोजेक्ट हैं वहाँ Zryna 0.2.3 चलाएँ। पहले निर्देश पढ़ें।',
	],
	target: ['Target', 'टारगेट'],
	all: ['Linux x64 · all three targets', 'Linux x64 · तीनों टारगेट'],
	fresh: ['New name', 'नया नाम'],
	name: ['New output name', 'नया आउटपुट नाम'],
	copy: ['Copy command', 'कमांड कॉपी करें'],
	copied: ['Copied. Run it in your terminal.', 'कॉपी हो गया। टर्मिनल में चलाएँ।'],
	manual: ['Select the command and copy it.', 'कमांड चुनें और कॉपी करें।'],
	result: ['Paste the complete JSON from that command', 'कमांड का पूरा JSON यहाँ डालें'],
	check: ['Compare result', 'नतीजा मिलाएँ'],
	clear: ['Clear JSON', 'JSON हटाएँ'],
	notice: [
		'Only the pasted response is compared. This cannot authenticate a compiler or source. Nothing is uploaded.',
		'सिर्फ़ इस उत्तर का मिलान होता है। इससे कंपाइलर या सोर्स की पहचान सिद्ध नहीं होती। कोई जानकारी अपलोड नहीं होती।',
	],
	paste: [
		'Paste a JSON response of up to 16,384 characters.',
		'पूरा JSON डालें। 16,384 वर्ण की सीमा है।',
	],
	syntax: ['Use only the JSON output of one command.', 'एक ही कमांड का JSON लें।'],
	duplicate: [
		'That output already exists. Choose New name and run the new command.',
		'यह आउटपुट पहले से है। नया नाम चुनकर नई कमांड चलाएँ।',
	],
	failed: [
		'The command failed. Read the diagnostics first.',
		'कमांड सफल नहीं हुई। पहले diagnostics देखें।',
	],
	shape: ['Expected a successful Zryna 0.2.3 run.', 'Zryna 0.2.3 के सफल run का JSON चाहिए।'],
	other: ['Check the exercise, target and output name.', 'सवाल, टारगेट और आउटपुट का नाम मिलाएँ।'],
	different: [
		'The response differs. Check the targets, types, values and diagnostics.',
		'अंतर मिला। टारगेट, टाइप, मान और diagnostics जाँचें।',
	],
	spelling: [
		'Keep the original output. Check for duplicate fields or a rewritten value.',
		'मूल JSON रखें। दोहराई गई फ़ील्ड या बदले हुए मान जाँचें।',
	],
	match: ['Matches the expected response.', 'नतीजा सही मिला।'],
	scored: ['correct predictions', 'सही उत्तर'],
	compared: ['exercises matched', 'सवालों के नतीजे मिले'],
	session: ['This session', 'इस सत्र में'],
};
export function labels(language) {
	return Object.fromEntries(
		Object.entries(strings).map(([key, pair]) => [key, pair[language === 'hi' ? 1 : 0]]),
	);
}
