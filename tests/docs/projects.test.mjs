import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { crc32 } from 'node:zlib';
import { storedZip } from '../../public/labs/projects/zip.js';
import {
	sourceBytes,
	prepareProject,
	starter,
	commands,
} from '../../public/labs/projects/project.js';
import { download, pack, projectFiles } from '../../tools/docs/projects/pack.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const [files, zip, guide] = await Promise.all([
	projectFiles(),
	readFile('public/' + download),
	readFile('src/content/docs/guides/projects.mdx', 'utf8'),
]);
const sha = (data, format = 'hex') => createHash('sha256').update(data).digest(format);
const compatibility = {
	compiler: '0.2.3',
	profile: 'control-flow-v1',
	targets: ['javascript', 'native-linux-x86_64', 'webassembly'],
};
const published = ['math-lab', 'measure-lab'];

// Decode the stored entries independently and check the offsets and both CRC fields.
function unpack(raw) {
	const data = Buffer.from(raw);
	const result = new Map();
	const end = data.length - 22;
	assert.equal(data.readUInt32LE(end), 0x06054b50);
	const count = data.readUInt16LE(end + 10);
	const start = data.readUInt32LE(end + 16);
	assert.equal(start + data.readUInt32LE(end + 12), end);
	assert.equal(data.readUInt16LE(end + 20), 0);
	let pos = 0,
		index = start;
	for (let i = 0; i < count; i++) {
		assert.equal(data.readUInt32LE(pos), 0x04034b50);
		assert.equal(data.readUInt16LE(pos + 8), 0);
		assert.equal(data.readUInt32LE(index), 0x02014b50);
		assert.equal(data.readUInt32LE(index + 42), pos);
		assert.deepEqual(data.subarray(index + 6, index + 32), data.subarray(pos + 4, pos + 30));
		const size = data.readUInt32LE(pos + 18);
		assert.equal(size, data.readUInt32LE(pos + 22));
		const length = data.readUInt16LE(pos + 26);
		const name = data.toString('ascii', pos + 30, pos + 30 + length);
		assert.equal(name, data.toString('ascii', index + 46, index + 46 + length));
		const payload = data.subarray(pos + 30 + length, pos + 30 + length + size);
		assert.equal(crc32(payload), data.readUInt32LE(pos + 14));
		assert(!result.has(name));
		result.set(name, payload);
		pos += 30 + length + size;
		index += 46 + length;
	}
	assert.equal(pos, start);
	assert.equal(index, end);
	return result;
}

test('the editor exports only the typed source and a matching 0.2.3 manifest', async () => {
	for (const input of [
		starter,
		starter.replaceAll('\n', '\r\n'),
		'// दो और दो\n' + starter,
		'// </script> & <b>',
	]) {
		const expected = Buffer.from(input.replaceAll('\r\n', '\n').trimEnd() + '\n');
		const { sha256, archive } = await prepareProject(input);
		assert.equal(sha256, sha(expected));
		const result = unpack(archive);
		assert.deepEqual(
			[...result.keys()],
			['first-sum/src/main.zry', 'first-sum/zryna.package.json'],
		);
		assert.deepEqual(result.get('first-sum/src/main.zry'), expected);
		const manifest = {
			compatibility,
			dependencies: [],
			files: [{ path: 'src/main.zry', sha256, size: expected.length }],
			format: 'zryna.package.v1',
			name: 'first-sum',
			source: { kind: 'local', locator: 'first-sum', revision: '' },
			version: '0.1.0',
		};
		assert.equal(
			result.get('first-sum/zryna.package.json').toString(),
			JSON.stringify(manifest) + '\n',
		);
	}
	const copy = await prepareProject(starter);
	assert.equal(
		sha(copy.archive),
		'ea32f7bbfc53a09e6e1a29786411c8260704006dd1b3d959833e799e0e443177',
	);
	assert.notEqual((await prepareProject(starter.replace(' - ', ' + '))).sha256, copy.sha256);
});

test('the project byte budget includes the last LF and multibyte text', async () => {
	for (const bad of [
		'',
		'\t\n',
		'x'.repeat(1024),
		'अ'.repeat(342),
		'x\0',
		'ab\udc01',
		'ab\u202ecd',
		'\ufeffabc',
	]) {
		assert(sourceBytes(bad).problem);
		await assert.rejects(prepareProject(bad));
	}
	for (const good of ['x'.repeat(1023), 'अ'.repeat(341) + '\r\n']) {
		assert.equal(sourceBytes(good).size, 1024);
		const entries = unpack((await prepareProject(good)).archive);
		assert.equal(entries.get('first-sum/src/main.zry').length, 1024);
	}
});

test('the ZIP writer rejects unsafe, overlapping and oversized entries', () => {
	const zipOf = (...names) => storedZip(new Map(names.map((name) => [name, Uint8Array.of(1)])));
	for (const path of [
		'',
		'../file',
		'/tmp/file',
		'src//file',
		'a/b/c/d/e',
		'a/../b',
		'src\\name',
		'res/NUL.txt',
		'foo.',
		'z:foo',
		'विषय',
	])
		assert.throws(() => zipOf(path));
	for (const set of [
		['a', 'a/b'],
		['a/b', 'A'],
		['b', 'B'],
		Array.from({ length: 33 }, (_, n) => 'f' + n),
	])
		assert.throws(() => zipOf(...set));
	for (const n of [0, 65537]) assert.throws(() => storedZip(new Map([['a', new Uint8Array(n)]])));
	const entries = new Map([
		['b', new Uint8Array(65536)],
		['a', new Uint8Array(65536)],
	]);
	assert.throws(() => storedZip(entries));
});

test('both frozen project locks match every source in the installed exercises', () => {
	const identity = (kind, raw) =>
		sha(Buffer.concat([Buffer.from('ZRYNA-PACKAGE-RELEASE-V1\0' + kind + '\0'), raw]));
	let count = 0;
	for (const project of published) {
		const raw = files.get(project + '/zryna.package.json');
		const manifest = JSON.parse(raw);
		assert.equal(manifest.format, 'zryna.package.v1');
		assert.deepEqual(manifest.compatibility, compatibility);
		assert.deepEqual(manifest.dependencies, []);
		const id = identity('manifest', raw);
		const sourceSha256 = identity(
			'source-files',
			Buffer.from(JSON.stringify(manifest.files) + '\n'),
		);
		const lock = {
			compatibility,
			format: 'zryna.lock.v1',
			packages: [{ dependencies: [], id, sourceSha256 }],
			root: id,
		};
		assert.equal(files.get(project + '/zryna.lock.json').toString(), JSON.stringify(lock) + '\n');
		for (const f of manifest.files) {
			const bytes = files.get(project + '/' + f.path);
			assert.equal(f.size, bytes.length);
			assert(f.size > 0 && f.size <= 1024);
			assert.equal(sha(bytes), f.sha256);
			count++;
		}
	}
	assert.equal(count, 20);
});

test('70 typed exercise rows use the checked entry points and unique output names', () => {
	const raw = files.get('cases.jsonl');
	assert.equal(sha(raw), '73829c7d847e94af22bc1ab56e5ea74f0b14001cefe2d1f63685eaceb18e0825');
	const rows = raw
		.toString()
		.trimEnd()
		.split('\n')
		.map((line) => JSON.parse(line));
	assert.equal(rows.length, 70);
	for (const [i, c] of rows.entries()) {
		assert.equal(c.name, 'example-' + String(i + 1).padStart(2, '0'));
		assert(published.includes(c.project));
		assert.match(c.export, /^[A-Za-z]+$/);
		const source = files.get(c.project + '/' + c.entry).toString();
		assert(source.includes('export function ' + c.export + '('));
		for (const x of c.args) assert(Number.isInteger(x) && x >= -2147483648 && x <= 2147483647);
		assert.equal(c.expected.type, typeof c.expected.value === 'boolean' ? 'bool' : 'i32');
		if (c.expected.type === 'i32')
			assert(
				Number.isInteger(c.expected.value) &&
					c.expected.value >= -2147483648 &&
					c.expected.value <= 2147483647,
			);
	}
	assert.equal(rows[0].expected.value, 2);
	assert.equal(rows[16].expected.value, 2147483647);
	assert.equal(rows[22].expected.value, false);
	assert.equal(rows[32].expected.value, rows[38].args[0]);
	assert.equal(rows[38].expected.value, rows[32].args[0]);
	assert.deepEqual(
		rows.slice(56, 60).map((c) => c.expected.value),
		[20, 1, 10, 1],
	);
});

test('the source kit is reproducible and the offline page has only hash-bound scripts and styles', async () => {
	assert.deepEqual(await pack(), zip);
	assert.equal(files.size, 30);
	const items = unpack(zip);
	const names = [...files.keys()].sort();
	assert.deepEqual(
		[...items.keys()],
		names.map((n) => 'Zryna-Projects/' + n),
	);
	for (const name of names) assert.deepEqual(items.get('Zryna-Projects/' + name), files.get(name));
	const sums = names
		.filter((n) => n !== 'SHA256SUMS')
		.map((n) => sha(files.get(n)) + '  ' + n + '\n')
		.join('');
	assert.equal(files.get('SHA256SUMS').toString(), sums);
	const page = files.get('write.html').toString();
	for (const tag of ['script', 'style']) {
		const matches = [
			...page.matchAll(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi')),
		];
		assert.equal(matches.length, 1);
		assert(page.includes("'sha256-" + sha(matches[0][1], 'base64') + "'"));
	}
	assert(page.includes("connect-src 'none'"));
	assert.doesNotMatch(
		page,
		/\b(?:fetch|eval|Function)\s*\(|\.innerHTML\b|https?:\/\/|<script[^>]*\bsrc=/i,
	);
	for (const command of commands) assert(guide.includes(command));
});

test('the guide binds the offline ZIP, the release, Hindi instructions and a script-free fallback', () => {
	const route = '/guides/projects/';
	const html = '<main>' + guide + '</main>';
	verifyContent(route, html, '', '');
	for (const token of [
		'शुरुआत',
		'project-load',
		sha(zip),
		'0.2.3 Developer Preview',
		'ZRYNA-P4004',
		'editor needs JavaScript',
	]) {
		assert.throws(() => verifyContent(route, html.replaceAll(token, 'missing'), '', ''));
	}
	assert.throws(() => verifyContent(route, html.replace('/' + download, '/wrong.zip'), '', ''));
});
