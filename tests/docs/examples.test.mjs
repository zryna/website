import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import { catalog, single } from '../../public/labs/examples/catalog.js';
import { matches } from '../../public/labs/examples/search.js';
import { question } from '../../public/labs/practice/questions.js';
import { edition } from '../../tools/docs/examples/export.mjs';
import { projectFiles } from '../../tools/docs/projects/pack.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const dir = 'public/labs/examples/0.2.3/';
const base = 'https://zryna.com/labs/examples/0.2.3/';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const [groups, original, generated, source, guide, text] = await Promise.all([
	catalog(),
	projectFiles(),
	edition(),
	readFile(dir + 'index.json'),
	readFile('src/content/docs/guides/examples.mdx', 'utf8'),
	readFile('public/llms.txt', 'utf8'),
]);
const index = JSON.parse(source);
const cases = original
	.get('cases.jsonl')
	.toString()
	.trimEnd()
	.split('\n')
	.map((line) => JSON.parse(line));

test('the plain and JSON indexes reproduce the published bytes and link to all eight topics', async () => {
	assert.equal(text, generated.plain);
	assert.deepEqual((await readdir(dir)).sort(), [...generated.parts.keys()].sort());
	assert.equal(generated.parts.size, 9);
	assert.deepEqual(source, generated.parts.get('index.json'));
	assert.equal(index.format, 'zryna.example-index.v1');
	assert.equal(index.compiler, '0.2.3');
	assert.equal(index.profile, 'control-flow-v1');
	assert.equal(index.target, 'webassembly');
	assert.equal(index.download.directory, 'Zryna-Practice');
	assert.equal(index.download.url, 'https://zryna.com/labs/practice/zryna-practice-0.2.3.zip');
	assert.equal(
		index.download.sha256,
		hash(await readFile('public' + new URL(index.download.url).pathname)),
	);
	assert(text.includes(base + 'index.json'));
	assert.deepEqual(
		index.topics.map((t) => t.topic),
		['addition', 'prices', 'linear', 'roots', 'position', 'velocity', 'readings', 'systems'],
	);
	assert.deepEqual(
		index.topics.flatMap((t) => t.names),
		cases.map((c) => c.name),
	);
	await Promise.all(
		index.topics.map(async (item, i) => {
			const file = item.topic + '.json';
			const raw = await readFile(dir + file);
			assert.deepEqual(raw, generated.parts.get(file));
			assert.equal(item.url, base + file);
			assert.equal(item.bytes, raw.length);
			assert(raw.length > 0 && raw.length <= 65536);
			assert.equal(item.sha256, hash(raw));
			const topic = JSON.parse(raw);
			assert.deepEqual(topic, groups[i]);
			assert.deepEqual(topic.download, index.download);
			assert.equal(topic.format, 'zryna.examples.v1');
			assert.equal(topic.topic, item.topic);
			assert.deepEqual(topic.title, item.title);
			assert.deepEqual(
				item.names,
				topic.examples.map((e) => e.name),
			);
			assert.deepEqual(item.exports, [...new Set(topic.examples.map((e) => e.export))]);
			assert.match(topic.notes.hi, /\p{Script=Devanagari}/u);
			assert(topic.notes.en.trim());
			assert(text.includes(item.url));
			assert(guide.includes(new URL(item.url).pathname));
			assert(guide.includes(item.names[0].slice(-2) + '–' + item.names.at(-1).slice(-2)));
		}),
	);
});

test('a saved example contains its entry and complete local import graph, with no unrelated files', () => {
	const known = new Map();
	for (const group of groups) {
		const manifest = JSON.parse(original.get(group.project + '/zryna.package.json'));
		const used = new Set();
		for (const example of group.examples) {
			const saved = single(group, example.name);
			assert.deepEqual(saved.examples, [example]);
			const paths = new Set([example.entry]);
			for (const path of paths) {
				used.add(path);
				const key = group.project + '/' + path;
				const bytes = original.get(key);
				assert(bytes, key);
				const file = saved.files.find((f) => f.path === path);
				assert.deepEqual(Buffer.from(file.text), bytes);
				assert.equal(file.sha256, hash(bytes));
				assert.equal(file.sha256, manifest.files.find((f) => f.path === path).sha256);
				const imports = [...file.text.matchAll(/\bfrom\s+"([^"]+)"/g)].map(([, name]) =>
					posix.join(posix.dirname(path), name),
				);
				assert.deepEqual(file.imports, imports);
				known.set(key, imports.length);
				for (const child of imports) paths.add(child);
			}
			assert.equal(example.modules[0], example.entry);
			assert.deepEqual([...example.modules].sort(), [...paths].sort());
			assert.deepEqual(
				saved.files.map((f) => f.path),
				[...paths].sort(),
			);
		}
		assert.deepEqual(
			group.files.map((f) => f.path),
			[...used].sort(),
		);
		assert.throws(() => single(group, 'missing'), /Unknown example/);
	}
	assert.equal(known.size, 20);
	assert.equal(
		[...known.values()].reduce((a, b) => a + b),
		18,
	);
});

test('all 70 signatures, commands, answers and bilingual explanations agree with the original exercises', () => {
	assert.equal(cases.length, 70);
	for (const group of groups) {
		assert.equal(group.compiler, '0.2.3');
		assert.equal(group.target, 'webassembly');
		assert.equal(group.profile, 'control-flow-v1');
		for (const e of group.examples) {
			const row = cases.find((r) => r.name === e.name);
			assert.equal(group.project, row.project);
			assert.equal(e.entry, row.entry);
			assert.equal(e.export, row.export);
			assert.deepEqual(e.expected, row.expected);
			assert.deepEqual(
				e.inputs.map((arg) => arg.value),
				row.args,
			);
			assert(e.inputs.every((arg) => arg.type === 'i32'));
			const params = e.inputs.map((arg) => arg.name + ': ' + arg.type).join(', ');
			assert(
				original
					.get(row.project + '/' + row.entry)
					.toString()
					.includes(
						'export function ' + row.export + '(' + params + '): ' + row.expected.type + ' {',
					),
			);
			assert.deepEqual(e.argv, [
				'zryna',
				'run',
				row.entry,
				'--project-root',
				row.project,
				'--profile',
				'control-flow-v1',
				'--target',
				'webassembly',
				'--name',
				'practice-w-' + row.name.slice(-2) + '-1',
				'--export',
				row.export,
				...row.args.map((v) => '--arg=i32:' + v),
				'--json',
			]);
			for (const lang of ['en', 'hi']) {
				const { problem, task, reasoning } = e.explanation[lang];
				assert.deepEqual([problem, task, reasoning], question(row, lang));
			}
		}
	}
});

test('status, substitution, root counts and fractions refer to the right companion examples', () => {
	let total = 0;
	for (const group of groups)
		for (const e of group.examples) {
			const args = e.inputs.map((x) => x.value);
			const roles = [];
			if (e.export === 'missingAddend') roles.push('substitute');
			if (['firstRoot', 'lastRoot'].includes(e.export)) roles.push('count');
			if (['linearInput', 'matchesInput'].includes(e.export)) roles.push('status');
			if (e.export.endsWith('Numerator')) roles.push('status', 'denominator');
			if (e.export.endsWith('Denominator')) roles.push('status', 'numerator');
			assert.deepEqual(
				e.related.map((r) => r.role),
				roles,
			);
			for (const link of e.related) {
				total++;
				const other = group.examples.find((item) => item.name === link.name);
				assert.equal(other.export, link.export);
				assert.equal(other.entry, link.entry);
				assert.deepEqual(
					other.inputs.map((v) => v.value),
					link.args,
				);
				assert.deepEqual(other.expected, link.expected);
				if (link.role === 'substitute') {
					assert.equal(other.export, 'sumMatches');
					assert.deepEqual(link.args, [args[0], e.expected.value, args[1]]);
					assert.deepEqual(link.expected, { type: 'bool', value: true });
				} else if (link.role === 'status') {
					const fn = { linear: 'linearStatus', readings: 'fitStatus', systems: 'systemStatus' }[
						group.topic
					];
					assert.equal(other.export, fn);
					assert.deepEqual(link.args, args.slice(0, link.args.length));
					if (e.export !== 'matchesInput') assert.equal(link.expected.value, 1);
				} else {
					assert.deepEqual(link.args, args);
					if (link.role === 'count') {
						assert.equal(other.export, 'rootCount');
						assert(link.expected.value > 0);
					} else {
						assert.equal(
							other.export.replace(/Numerator|Denominator/, ''),
							e.export.replace(/Numerator|Denominator/, ''),
						);
						assert(other.export.toLowerCase().endsWith(link.role));
						if (link.role === 'denominator') assert(link.expected.value > 0);
					}
				}
			}
		}
	assert.equal(total, 38);
});

test('search handles English, Hindi, reordered addition, source paths and exact exercise numbers', () => {
	const names = (query) => matches(groups, query).map((h) => h.example.name);
	assert.deepEqual(
		names('   '),
		cases.map((r) => r.name),
	);
	for (const e of cases) {
		const digits = e.name.slice(-2);
		const hi = digits.replace(/\d/g, (n) => '०१२३४५६७८९'[Number(n)]);
		for (const q of [digits, hi, '#' + hi, e.name.toUpperCase()])
			assert.deepEqual(names(q), [e.name]);
		assert(names(e.export).includes(e.name));
		assert(names(e.entry).includes(e.name));
	}
	for (const q of ['२ + ? = ४', 'x+२=४', ' 2 + X = 4 ', 'missingAddend'])
		assert.deepEqual(names(q), ['example-01']);
	assert.deepEqual(names('2+2=4'), ['example-02']);
	assert(names('वेग').includes('example-39'));
	assert(names('भिन्न 5/4').includes('example-46'));
	assert(names('linear src/divide.zry').includes('example-11'));
	for (const query of [null, [], {}, '#0', 'example-71', '<b>', 'x'.repeat(97), '2+x=99', '.*'])
		assert.deepEqual(names(query), []);
});

test('the published guide keeps its static instructions and local-only search', async () => {
	const check = (source) =>
		verifyContent('/guides/examples/', '<main>' + source + '</main>', '', '');
	check(guide);
	for (const token of [
		'examples-load',
		'Search needs JavaScript',
		'zryna.example-index.v1',
		'sumMatches true',
		'5/4 सेमी प्रति सेकंड',
		'उदाहरण कैसे पढ़ें',
	])
		assert.throws(() => check(guide.replaceAll(token, '')), undefined, token);
	for (const token of [
		'/llms.txt',
		'/labs/examples/0.2.3/index.json',
		'/guides/practice/#take-it-offline',
		'/guides/projects/#get-ready',
		'/labs/examples/lab.js',
	])
		assert(guide.includes(token));
	const sources = await Promise.all(
		['lab', 'catalog', 'search'].map((n) => readFile('public/labs/examples/' + n + '.js', 'utf8')),
	);
	assert.doesNotMatch(
		sources.join('\n'),
		/\b(?:fetch|eval|Function|XMLHttpRequest|sendBeacon|WebSocket)\s*\(|\.(?:innerHTML|outerHTML|insertAdjacentHTML)\b/,
	);
});
