import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { book } from '../../public/labs/practice/book.js';
import { question, topic, topics } from '../../public/labs/practice/questions.js';
import { labels } from '../../public/labs/practice/labels.js';
import { compareRun, predict, instruction } from '../../public/labs/practice/results.js';
import { download, pack } from '../../tools/docs/practice/pack.mjs';
import { projectFiles } from '../../tools/docs/projects/pack.mjs';
import { unpack } from './zip-entries.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const [edition, downloaded, original, guide, moduleText] = await Promise.all([
	pack(),
	readFile('public/' + download),
	projectFiles(),
	readFile('src/content/docs/guides/practice.mdx', 'utf8'),
	readFile('public/labs/practice/book.js', 'utf8'),
]);
const hash = (bytes, format = 'hex') => createHash('sha256').update(bytes).digest(format);
const sample = book.cases[0];

test('all explanations are tied to the exact project rows and source inventory', () => {
	assert.equal(
		hash(original.get('cases.jsonl')),
		'73829c7d847e94af22bc1ab56e5ea74f0b14001cefe2d1f63685eaceb18e0825',
	);
	assert.deepEqual(
		book.cases,
		original
			.get('cases.jsonl')
			.toString()
			.trimEnd()
			.split('\n')
			.map((line) => JSON.parse(line)),
	);
	assert.equal(Object.keys(book.sources).length, 20);
	assert.equal(edition.module, moduleText);
	assert.equal(topics.length, 8);
	assert.deepEqual(
		topics.map((_, i) => book.cases.filter((row) => topic(row) === i).length),
		[3, 6, 16, 7, 6, 6, 11, 15],
	);
	for (const row of book.cases) {
		const path = row.project + '/' + row.entry;
		assert.equal(book.sources[path], original.get(path).toString());
		assert(book.sources[path].includes('export function ' + row.export + '('));
		for (const lang of ['en', 'hi']) {
			const parts = question(row, lang);
			assert.equal(parts.length, 3);
			for (const part of parts) {
				assert(part.trim());
				assert.doesNotMatch(part, /NaN|undefined|Infinity/);
			}
			if (lang === 'hi') assert.match(parts[1], /\p{Script=Devanagari}/u);
		}
	}
	assert.deepEqual(Object.keys(labels('hi')), Object.keys(labels('en')));
	assert.match(question(book.cases[22], 'en')[2], /-2147483650/);
	assert.match(question(book.cases[39], 'hi')[2], /वेग/);
	assert.match(question(book.cases[45], 'en')[2], /5\/4/);
	assert.match(question(book.cases[62], 'en')[2], /1\/2/);
});

test('predictions preserve the integer and boolean distinction in both scripts', () => {
	for (const row of book.cases) {
		const text = String(row.expected.value);
		assert.equal(predict(row, text), 'right');
		const localized = text.replace(/[0-9]/g, (x) => '०१२३४५६७८९'[Number(x)]).replace('-', '−');
		assert.equal(predict(row, localized), 'right');
		assert.equal(
			predict(
				row,
				row.expected.type === 'bool' ? String(!row.expected.value) : String(row.expected.value + 1),
			),
			'again',
		);
	}
	for (const raw of ['', 'true', '  ', '2.0', '2e0', '2 0', '0x2', '--2', '2.0000000000000003'])
		assert.equal(predict(sample, raw), 'integer');
	assert.equal(predict(book.cases[1], '1'), 'boolean');
	assert.equal(predict(book.cases[1], ' TRUE '), 'right');
});

test('all target and exercise combinations have distinct names and fixed arguments', () => {
	const names = new Set();
	for (const row of book.cases)
		for (const target of ['javascript', 'webassembly', 'all']) {
			const { stem, command } = instruction(row, target, 1);
			assert(!names.has(stem));
			names.add(stem);
			assert.match(
				command,
				/^zryna run src\/[a-z]+\.zry --project-root (math|measure)-lab --profile control-flow-v1 --target (javascript|webassembly|all) --name practice-[jwa]-\d\d-1 --export [a-zA-Z]+( --arg=i32:-?\d+)+ --json$/,
			);
			assert.deepEqual(
				command
					.split(' --arg=i32:')
					.slice(1)
					.map((s) => Number(s.split(' ')[0])),
				row.args,
			);
			assert.equal(instruction(row, target, 2).stem, stem.slice(0, -1) + '2');
		}
	assert.equal(names.size, 210);
	assert(guide.includes(instruction(sample, 'javascript', 1).command));
	for (const change of [
		{ entry: 'src/other.zry --help' },
		{ name: 'example-00' },
		{ project: '../test' },
		{ export: 'f()' },
		{ args: ['2'] },
		{ args: [2147483648] },
		{ args: [1.2] },
		{ args: [] },
	]) {
		assert.throws(() => instruction({ ...sample, ...change }, 'javascript', 1));
	}
	for (const target of ['native', 'all ', '--help', 0])
		assert.throws(() => instruction(sample, target, 1));
	for (const counter of [0, -1, 1.3, 1e19, '2'])
		assert.throws(() => instruction(sample, 'javascript', counter));
});

function fixture(row, mode, round) {
	const stem = instruction(row, mode, round).stem;
	return {
		command: 'run',
		version: 1,
		ok: true,
		diagnostics: [],
		manifest: '.zryna/out/' + stem + '.run/zryna-manifest-v2.json',
		results: (mode === 'all' ? ['javascript', 'webassembly', 'native'] : [mode]).map((target) => ({
			target,
			outcome: { kind: 'returned', value: { ...row.expected } },
		})),
	};
}

test('only the requested attempt and ordered typed outcomes match', () => {
	for (const row of book.cases)
		for (const target of ['javascript', 'webassembly', 'all']) {
			const response = fixture(row, target, 2);
			const raw = JSON.stringify(response, null, 2);
			assert.equal(compareRun(row, target, 2, raw), 'match');
			assert.equal(compareRun(row, target, 1, raw), 'other');
			response.results[0].outcome.value.value = String(row.expected.value);
			assert.equal(compareRun(row, target, 2, JSON.stringify(response)), 'different');
		}
	const check = (raw) => compareRun(sample, 'all', 1, raw);
	const normal = JSON.stringify(fixture(sample, 'all', 1));
	for (const edit of [
		(d) => delete d.ok,
		(d) => (d.ok = false),
		(d) => (d.version = 2),
		(d) => (d.command = 'build'),
		(d) => d.diagnostics.push({}),
		(d) => (d.manifest = 'sample.json'),
		(d) => d.results.pop(),
		(d) => d.results.reverse(),
		(d) => d.results.push(d.results[0]),
		(d) => (d.results[1].target = 'javascript'),
		(d) => (d.results[2].outcome.kind = 'trapped'),
		(d) => (d.results[1].outcome.value.type = 'bool'),
		(d) => (d.results[0].outcome.value.value = 3),
		(d) => (d.note = 'unrecognized'),
		(d) => (d.results = null),
		(d) => (d.results[1] = null),
	]) {
		const changed = JSON.parse(normal);
		edit(changed);
		assert.notEqual(check(JSON.stringify(changed)), 'match');
	}
	for (const n of ['2.00000000000000001', '2e0', '7,"value":2']) {
		assert.equal(check(normal.replace('"value":2', '"value":' + n)), 'spelling');
	}
	assert.equal(check(' '.repeat(16384) + normal), 'paste');
	assert.equal(check(''), 'paste');
	assert.equal(check('{'), 'syntax');
	assert.equal(check('null'), 'shape');
	assert.equal(check('{"ok":false,"diagnostics":[{"code":"ZRYNA-C1009"}]}'), 'duplicate');
	assert.equal(check('{"ok":false}'), 'failed');
});

test('the offline book includes the original two locked projects and only local scripts', () => {
	assert.deepEqual(downloaded, edition.zip);
	const entries = unpack(downloaded);
	assert.equal(entries.size, 30);
	assert.equal(entries.size, edition.files.size);
	for (const [name, bytes] of edition.files) {
		assert.deepEqual(entries.get('Zryna-Practice/' + name), bytes);
		if (!['practice.html', 'README.md', 'SHA256SUMS'].includes(name))
			assert.deepEqual(bytes, original.get(name));
	}
	assert.deepEqual(original.get('cases.jsonl'), edition.files.get('cases.jsonl'));
	const sums = [...edition.files.keys()]
		.filter((n) => n !== 'SHA256SUMS')
		.sort()
		.map((n) => hash(edition.files.get(n)) + '  ' + n + '\n')
		.join('');
	assert.equal(edition.files.get('SHA256SUMS').toString(), sums);
	const page = edition.files.get('practice.html').toString();
	for (const [pattern, directive] of [
		[/<style>([\s\S]*?)<\/style>/, 'style-src'],
		[/<script type="module">([\s\S]*?)<\/script>/, 'script-src'],
	]) {
		const data = pattern.exec(page)[1];
		assert(page.includes(directive + " 'sha256-" + hash(data, 'base64') + "'"));
	}
	assert(page.includes("connect-src 'none'"));
	assert.doesNotMatch(
		page,
		/\b(?:fetch|eval|Function)\s*\(|\.innerHTML\b|https?:\/\/|<script[^>]*\bsrc=/i,
	);
	assert(
		edition.files
			.get('README.md')
			.toString()
			.includes(instruction(sample, 'javascript', 1).command),
	);
});

test('the published page retains the download, setup, bilingual instructions and fallback', () => {
	const check = (source) =>
		verifyContent('/guides/practice/', '<main>' + source + '</main>', '', '');
	check(guide);
	assert(guide.includes(hash(downloaded)));
	for (const token of [
		hash(downloaded),
		download,
		'practice-load',
		'exercise book needs JavaScript',
		'पहला सवाल',
		'practice-j-01-1',
		'0.2.3 Developer Preview',
		'ZRYNA-C1009',
	]) {
		assert.throws(() => check(guide.replaceAll(token, '')), undefined, token);
	}
});
