import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { crc32 } from 'node:zlib';
import { parse } from 'parse5';
import { createSolver } from '../../public/labs/equations/solver.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';
import { archive } from '../../tools/docs/math/archive.mjs';
import { lessonPresentation } from '../../tools/docs/math/explainer.js';
import { download, filesForDownload, lesson } from '../../tools/docs/math/pack.mjs';

const read = (path) => readFile(new URL('../../' + path, import.meta.url));
const digest = (b, enc = 'hex') => createHash('sha256').update(b).digest(enc);
const [files, zip, guide, english] = await Promise.all([
	filesForDownload(),
	read('public/' + download),
	read('src/content/docs/guides/ganit.mdx').then((x) => x.toString()),
	read('src/content/docs/guides/equations.mdx').then((x) => x.toString()),
]);
const names = [
	'LICENSE',
	'NOTICE',
	'README.md',
	'SHA256SUMS',
	'equations-0a95f337.wasm',
	'equations.zry',
	'expected.jsonl',
	'learn.html',
	'motion-15275256.wasm',
	'motion.zry',
	'package.json',
	'request.schema.json',
	'requests.jsonl',
	'solve.mjs',
	'solver.js',
];
const url = '/labs/ganit/zryna-math-v1.zip';

test('the published math kit is reproducible with a closed, flat inventory', () => {
	assert.equal('/' + download, url);
	assert.deepEqual([...files.keys()].sort(), names);
	assert.deepEqual(archive(files), zip);
	assert.deepEqual(archive(new Map([...files].reverse())), zip);
	const sums = names
		.filter((n) => n !== 'SHA256SUMS')
		.map((n) => digest(files.get(n)) + '  ' + n + '\n')
		.join('');
	assert.equal(files.get('SHA256SUMS').toString(), sums);
	assert(guide.includes(digest(zip)));
	for (const text of [guide, english]) assert(text.includes('href="' + url + '" download'));
});

test('the ZIP directory points to complete stored bytes and matching checksums', () => {
	assert(zip.length < 128 * 1024);
	const end = zip.length - 22;
	const word = (offset) => zip.readUInt16LE(offset);
	const dword = (offset) => zip.readUInt32LE(offset);
	assert.equal(dword(end), 0x06054b50);
	assert.equal(word(end + 8), names.length);
	assert.equal(word(end + 10), names.length);
	assert.equal(word(end + 20), 0);
	const start = dword(end + 16);
	assert.equal(start + dword(end + 12), end);
	let entry = start,
		offset = 0;
	for (const name of names) {
		const bytes = files.get(name);
		const path = Buffer.from('Zryna-Math/' + name);
		assert.equal(dword(entry), 0x02014b50);
		assert.equal(dword(entry + 42), offset);
		assert.equal(dword(offset), 0x04034b50);
		assert.equal(word(entry + 30) + word(entry + 32) + word(entry + 34), 0);
		assert.equal(word(offset + 28), 0);
		assert.deepEqual(zip.subarray(entry + 6, entry + 32), zip.subarray(offset + 4, offset + 30));
		assert.equal(word(offset + 6) + word(offset + 8), 0);
		assert.equal(word(offset + 26), path.length);
		assert.equal(dword(offset + 14), crc32(bytes));
		assert.equal(dword(offset + 18), bytes.length);
		assert.equal(dword(offset + 22), bytes.length);
		assert.deepEqual(zip.subarray(entry + 46, entry + 46 + path.length), path);
		assert.deepEqual(zip.subarray(offset + 30, offset + 30 + path.length), path);
		offset += 30 + path.length;
		assert.deepEqual(zip.subarray(offset, offset + bytes.length), bytes);
		offset += bytes.length;
		entry += 46 + path.length;
	}
	assert.equal(offset, start);
	assert.equal(entry, end);
});

test('unsafe file names, empty entries and oversized downloads are refused', () => {
	for (const name of ['../file', 'outer/file', 'sub\\folder', '', 'é', 'a'.repeat(65)]) {
		assert.throws(() => archive(new Map([[name, Buffer.of(1)]])));
	}
	for (const size of [0, 65537])
		assert.throws(() => archive(new Map([['bad', Buffer.alloc(size)]])));
	assert.throws(() =>
		archive(
			new Map([
				['a', Buffer.alloc(65536)],
				['b', Buffer.alloc(65536)],
			]),
		),
	);
});

const html = files.get('learn.html').toString();
function findTags(tag) {
	const result = [];
	function visit(n) {
		if (n.tagName === tag) result.push(n);
		for (const child of n.childNodes ?? []) visit(child);
	}
	visit(parse(html));
	return result;
}
const attr = (node, name) => node.attrs.find((a) => a.name === name)?.value;
function inline(tag) {
	const nodes = findTags(tag);
	assert.equal(nodes.length, 1);
	return nodes[0].childNodes.map((n) => n.value).join('');
}

test('the browser lesson pins its style and script and needs no external resources', () => {
	const policy = findTags('meta').find((m) => attr(m, 'http-equiv') === 'Content-Security-Policy');
	const csp = attr(policy, 'content');
	assert.equal(attr(findTags('html')[0], 'lang'), 'hi');
	for (const tag of ['script', 'style'])
		assert(csp.includes("'sha256-" + digest(inline(tag), 'base64') + "'"));
	for (const directive of ["default-src 'none'", "connect-src 'none'", "form-action 'none'"])
		assert(csp.includes(directive));
	assert(!/unsafe-inline|'unsafe-eval'/.test(csp));
	assert.doesNotMatch(html, /\b(?:src|href)=["']|https?:\/\//i);
	assert(inline('script').startsWith(files.get('solver.js').toString()));
	assert(
		findTags('fieldset').some((n) => attr(n, 'id') === 'workspace' && attr(n, 'disabled') === ''),
	);
});

test('the embedded sources, modules, and all thirteen expected answers agree with the CLI inputs', async () => {
	const matched = inline('script').match(/^const bundled = (.+);$/m);
	const actual = JSON.parse(matched[1]);
	for (const name of ['equations.zry', 'motion.zry'])
		assert.equal(actual.source[name], files.get(name).toString());
	const solve = await createSolver((name) => {
		const bytes = Buffer.from(actual.modules[name], 'base64');
		assert.deepEqual(bytes, files.get(name));
		return bytes;
	});
	assert.equal(actual.questions.length, 13);
	assert.equal(actual.expected.length, 13);
	for (const [i, q] of actual.questions.entries())
		assert.deepEqual(solve(JSON.stringify(q)), actual.expected[i]);
	for (const [name, rows] of [
		['requests', actual.questions],
		['expected', actual.expected],
	]) {
		assert.equal(
			rows.map((row) => JSON.stringify(row) + '\n').join(''),
			files.get(name + '.jsonl').toString(),
		);
	}
});

test('source text stays data even when it resembles page markup', async () => {
	const changed = new Map(files);
	changed.set('motion.zry', Buffer.from('<script>data</script>'));
	const result = (await lesson(changed)).toString();
	assert.equal(result.match(/<\/script>/gi).length, 1);
	assert.equal(
		JSON.parse(result.match(/^const bundled = (.+);$/m)[1]).source['motion.zry'],
		'<script>data</script>',
	);
	changed.set('solver.js', Buffer.from('</script>'));
	await assert.rejects(lesson(changed));
});

test('Hindi steps explain every preset and reject inconsistent polynomial or motion results', async () => {
	const ui = lessonPresentation();
	const data = JSON.parse(inline('script').match(/^const bundled = (.+);$/m)[1]);
	const solve = await createSolver((name) => files.get(name));
	assert.equal(data.questions.length, ui.examples.length);
	for (const [i, q] of data.questions.entries()) {
		const result = data.expected[i];
		const proof = ui.reasoning(q, result, solve);
		assert(proof.equation.length > 0);
		assert(proof.explain.length > 0);
		assert(ui.answerLabel(q, result).length > 0);
	}
	assert.equal(ui.answerLabel(data.questions[0], data.expected[0]), '2');
	assert.equal(ui.answerLabel(data.questions[7], data.expected[7]), '16 cm');
	assert.equal(ui.answerLabel(data.questions[11], data.expected[11]), '1 s और 3 s');
	assert.throws(() =>
		ui.reasoning(data.questions[3], { ...data.expected[3], values: [2, 4] }, solve),
	);
	assert.throws(() =>
		ui.reasoning(data.questions[11], data.expected[11], () => ({ ok: true, value: 0 })),
	);
});

test('the Hindi guide keeps the examples, digest, and a single exact download', () => {
	const route = '/guides/ganit/';
	const body =
		'<main>Zryna में गणित और गति Zryna-Math/learn.html 2 + 2 = 4 1 और 3 सेकंड node solve.mjs 41c36fef ' +
		digest(zip) +
		' <a href="' +
		url +
		'" download>ZIP</a></main>';
	verifyContent(route, body);
	for (const invalid of [
		body.replace('download', ''),
		body.replace(url, '/elsewhere/'),
		body.replace(digest(zip), '0'.repeat(64)),
		body.replace('1 और 3 सेकंड', '1 सेकंड'),
		body + body,
	]) {
		assert.throws(() => verifyContent(route, invalid));
	}
	const source = guide
		.match(/```ts\n([^`]+)```/)[1]
		.trim()
		.replace(/\s+/g, ' ');
	assert(files.get('motion.zry').toString().replace(/\s+/g, ' ').includes(source));
});
