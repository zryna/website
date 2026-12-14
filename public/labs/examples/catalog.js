import { book } from '../practice/book.js';
import { topics, question, topic } from '../practice/questions.js';
import { instruction } from '../practice/results.js';

const site = 'https://zryna.com';
export const base = site + '/labs/examples/0.2.3/';
export const download = {
	url: site + '/labs/practice/zryna-practice-0.2.3.zip',
	sha256: 'ba5961581516d058e82ff5761401668b3ef2f83782db9cf097b6e671a543cd16',
	directory: 'Zryna-Practice',
};
const setup = {
	compiler: '0.2.3',
	channel: 'Developer Preview',
	release: 'https://github.com/zryna/zryna/releases/tag/v0.2.3',
	profile: 'control-flow-v1',
	target: 'webassembly',
	download,
};
export const keys = [
	'addition',
	'prices',
	'linear',
	'roots',
	'position',
	'velocity',
	'readings',
	'systems',
];

const notes = [
	[
		'Addition and subtraction wrap as i32. To solve over the integers, see linearStatus with a = 1.',
		'जोड़ और घटाव i32 की सीमा पर लपेटते हैं। पूर्णांक हल के लिए linearStatus में a = 1 रखें।',
	],
	[
		'Each item count must be 0 through 100. A total of −1 signals an invalid count.',
		'हर वस्तु की गिनती 0 से 100 के बीच रखें। −1 का अर्थ गलत गिनती है।',
	],
	[
		'For ax + b = c, linearStatus returns 0 for no integer, 1 for one i32, 2 for any i32 and 3 for a solution outside i32. Read linearInput only for status 1.',
		'ax + b = c में linearStatus का 0 कोई पूर्णांक हल नहीं, 1 एक i32, 2 हर i32 और 3 सीमा से बाहर का हल है। केवल 1 मिलने पर linearInput पढ़ें।',
	],
	[
		'Use coefficients and x in −1000…1000. Test integers from low through high, with low ≤ high. Bad inputs give −1 for rootCount, 1001001001 for evaluate and 1002 for firstRoot or lastRoot. A missing root gives 1001.',
		'गुणांक और x को −1000…1000 में रखें। low से high तक हर पूर्णांक जाँचें। गलत सीमा पर rootCount से −1, evaluate से 1001001001 और firstRoot या lastRoot से 1002 मिलते हैं। मूल न मिले तो 1001 आता है।',
	],
	[
		'Start at zero. Initial velocity is within ±100 cm/s, constant acceleration within ±10 cm/s² and time 0…60 s. Divide the result by two for cm. The code 48001 means invalid input.',
		'गाड़ी शून्य से चलती है। शुरुआती वेग ±100 सेमी/सेकंड, समान त्वरण ±10 सेमी/सेकंड² और समय 0…60 सेकंड में रखें। सेमी के लिए उत्तर को दो से भाग दें। 48001 गलत इनपुट है।',
	],
	[
		'The destination counts half-centimetres. Use acceleration within ±10 cm/s² and time 0…60 s. Velocity ranges from −100 to 100 cm/s. Codes 101, 102 and 103 mean unreachable, invalid and any allowed velocity respectively.',
		'मंज़िल आधे सेमी में दें। त्वरण ±10 सेमी/सेकंड² और समय 0…60 सेकंड में रखें। वेग −100 से 100 सेमी/सेकंड तक है। 101 असंभव, 102 गलत इनपुट और 103 हर मान्य वेग के लिए है।',
	],
	[
		'Use 0…20 s and ±3000 half-centimetres. fitStatus returns −1 for invalid, 0 for impossible, 1 for unique and 2 for several models. Only for 1, pair each numerator with its positive denominator. Units are cm/s, cm/s² and cm for predictions at 0…20 s.',
		'समय 0…20 सेकंड और माप ±3000 आधे सेमी में लें। fitStatus का −1 गलत, 0 असंभव, 1 एक और 2 कई मॉडल हैं। केवल 1 पर अंश को उसके धनात्मक हर से मिलाएँ। इकाइयाँ सेमी/सेकंड, सेमी/सेकंड² और 0…20 सेकंड पर स्थिति के लिए सेमी हैं।',
	],
	[
		'For ax + by = c and dx + ey = f use inputs within ±32767. systemStatus returns −1 for invalid, 0 for none, 1 for one pair, 2 for a line and 3 for all pairs. Use reduced fractions only for status 1.',
		'ax + by = c और dx + ey = f में इनपुट ±32767 में रखें। systemStatus का −1 गलत इनपुट, 0 कोई हल नहीं, 1 एक जोड़ी, 2 एक रेखा और 3 हर जोड़ी है। केवल 1 मिलने पर सरल भिन्न पढ़ें।',
	],
];

const both = ([en, hi]) => ({ en, hi });
const explain = (row, lang) => {
	const [problem, task, reasoning] = question(row, lang);
	return { problem, task, reasoning };
};

// Only the shipped examples use this line layout. The compiler owns the grammar.
function directImports(text) {
	return text
		.split('\n')
		.filter((line) => /^import\b/.test(line))
		.map((line) => {
			const found = /^import \{ [a-zA-Z]+(?:, [a-zA-Z]+)* \} from "\.\/([a-z]+\.zry)";$/.exec(line);
			if (!found) throw Error('Unexpected example import');
			return 'src/' + found[1];
		});
}

function modules(project, entry, files) {
	const paths = new Set();
	const active = new Set();
	function visit(path) {
		if (active.has(path)) throw Error('Cyclic example import');
		if (paths.has(path)) return;
		const file = files.get(project + '/' + path);
		if (!file) throw Error('Missing example module');
		paths.add(path);
		active.add(path);
		for (const child of file.imports) visit(child);
		active.delete(path);
	}
	visit(entry);
	return [...paths];
}

function parameters(text, row) {
	const prefix = 'export function ' + row.export + '(';
	const line = text.split('\n').find((line) => line.startsWith(prefix));
	const parts = line
		?.slice(prefix.length)
		.match(/^([a-zA-Z0-9]+: i32(?:, [a-zA-Z0-9]+: i32)*)\): (bool|i32) \{$/);
	if (!parts || parts[2] !== row.expected.type) throw Error('Unexpected example signature');
	const names = parts[1].split(', ').map((p) => p.split(':')[0]);
	if (names.length !== row.args.length) throw Error('Wrong example arity');
	return names.map((name, i) => ({ name, type: 'i32', value: row.args[i] }));
}

function related(row, rows) {
	const links = [];
	function match(role, fn, args) {
		const found = rows.filter(
			(v) =>
				v.export === fn && v.args.length === args.length && v.args.every((x, i) => args[i] === x),
		);
		if (found.length !== 1) throw Error('Missing or ambiguous companion example');
		const [other] = found;
		links.push({
			role,
			name: other.name,
			entry: other.entry,
			export: fn,
			args,
			expected: other.expected,
		});
	}
	const { export: fn, args } = row;
	if (fn === 'missingAddend')
		match('substitute', 'sumMatches', [args[0], row.expected.value, args[1]]);
	if (fn === 'firstRoot' || fn === 'lastRoot') match('count', 'rootCount', args);
	if (fn === 'linearInput' || fn === 'matchesInput')
		match('status', 'linearStatus', args.slice(0, 3));
	if (/(Numerator|Denominator)$/.test(fn)) {
		const pair = fn.startsWith('x') || fn.startsWith('y');
		match('status', pair ? 'systemStatus' : 'fitStatus', args.slice(0, pair ? 6 : 4));
		const target = fn.endsWith('Numerator') ? 'Denominator' : 'Numerator';
		match(target.toLowerCase(), fn.replace(/(Numerator|Denominator)$/, target), args);
	}
	return links;
}

export async function catalog() {
	const encode = new TextEncoder();
	const files = new Map(
		await Promise.all(
			Object.entries(book.sources).map(async ([name, text]) => {
				const bytes = encode.encode(text);
				const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
				const sha256 = Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('');
				return [
					name,
					{ path: name.split('/').slice(1).join('/'), imports: directImports(text), sha256, text },
				];
			}),
		),
	);
	return keys.map((key, index) => {
		const rows = book.cases.filter((row) => topic(row) === index);
		const project = rows[0].project;
		const examples = rows.map((row) => {
			if (row.project !== project) throw Error('Mixed example projects');
			const argv = instruction(row, setup.target, 1).command.split(' ');
			const paths = modules(project, row.entry, files);
			const text = files.get(project + '/' + row.entry).text;
			return {
				name: row.name,
				entry: row.entry,
				export: row.export,
				inputs: parameters(text, row),
				expected: row.expected,
				related: related(row, rows),
				explanation: { en: explain(row, 'en'), hi: explain(row, 'hi') },
				modules: paths,
				argv,
			};
		});
		const paths = new Set(examples.flatMap((e) => e.modules));
		return {
			format: 'zryna.examples.v1',
			topic: key,
			title: both(topics[index]),
			notes: both(notes[index]),
			...setup,
			project,
			files: [...paths].sort().map((path) => files.get(project + '/' + path)),
			examples,
		};
	});
}

export function single(group, name) {
	const selected = group.examples.find((e) => e.name === name);
	if (!selected) throw Error('Unknown example');
	const wanted = new Set(selected.modules);
	return { ...group, files: group.files.filter((f) => wanted.has(f.path)), examples: [selected] };
}
