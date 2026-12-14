import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { instruction } from '../../public/labs/practice/results.js';
import {
	checkOne,
	checkResponse,
	invocation,
	lessons,
	main,
	makeWorkspace,
	options,
	stageSources,
	tidy,
} from '../../tools/docs/examples/check/check.mjs';
import { download, kitFiles, pack } from '../../tools/docs/examples/check/pack.mjs';
import { projectFiles } from '../../tools/docs/projects/pack.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';
import { unpack } from './zip-entries.mjs';

const [files, original, zip, guide, practice, index] = await Promise.all([
	kitFiles(),
	projectFiles(),
	readFile('public/' + download),
	readFile('src/content/docs/guides/examples.mdx', 'utf8'),
	readFile('src/content/docs/guides/practice.mdx', 'utf8'),
	readFile('public/llms.txt', 'utf8'),
]);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const version = { format: 'zryna.example-check.v1', compiler: '0.2.3' };

function extract(t) {
	const root = mkdtempSync(join(tmpdir(), 'zryna-check-test-'));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const [name, bytes] of files) {
		const path = join(root, name);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, bytes, { flag: 'wx' });
	}
	return root;
}

function sample(row, target) {
	return {
		ok: true,
		version: 1,
		command: 'run',
		manifest: '.zryna/out/' + instruction(row, target, 1).stem + '.run/zryna-manifest-v2.json',
		results: [{ target, outcome: { kind: 'returned', value: { ...row.expected } } }],
		diagnostics: [],
	};
}

test('the local download reproduces both locked projects, fixed examples and checksums', async () => {
	assert.deepEqual(await pack(), zip);
	const archive = unpack(zip);
	assert.equal(archive.size, 31);
	assert.equal(files.size, archive.size);
	for (const [name, bytes] of files) {
		assert.deepEqual(archive.get('Zryna-Check/' + name), bytes);
		if (!['check.mjs', 'manifest-pins.json', 'README.md', 'SHA256SUMS'].includes(name))
			assert.deepEqual(bytes, original.get(name));
	}
	const sums = [...files.keys()]
		.filter((name) => name !== 'SHA256SUMS')
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	assert.equal(files.get('SHA256SUMS').toString(), sums);
	assert(!files.has('write.html'));
	const command = files.get('check.mjs').toString();
	assert.doesNotMatch(
		command,
		/\b(?:fetch|eval|execSync|Function)\s*\(|shell:\s*true|\bnode:(?:net|https?|tls)\b/,
	);
});

test('the guide identifies the download and distinguishes fixed input checks from execution', () => {
	const verify = (source) =>
		verifyContent('/guides/examples/', '<main>' + source + '</main>', '', '');
	verify(guide);
	for (const token of [
		'/' + download,
		'node check.mjs --check',
		'zryna.example-check.v1',
		'एक या सभी सवाल चलाएँ',
	])
		assert.throws(() => verify(guide.replaceAll(token, '')));
	assert(guide.includes(sha(zip)));
	assert(guide.includes('"ran":false'));
	assert(practice.includes('/guides/examples/#check-one-or-all'));
	assert(index.includes('https://zryna.com/guides/examples/#check-one-or-all'));
	assert(index.includes('zryna.example-check.v1'));
});

test('accept only fixed numbers, complete paths and supported targets', () => {
	const root = join(tmpdir(), 'Example Folder');
	for (const [number, id] of [
		['०१', 1],
		['1', 1],
		['09', 9],
		['४६', 46],
		['७०', 70],
		['all', null],
	]) {
		assert.deepEqual(options([number, root]), { action: 'run', id, root, target: 'webassembly' });
		assert.equal(options([number, root, 'javascript']).target, 'javascript');
	}
	for (const args of [
		[],
		['1'],
		['--check', root],
		['01', '.'],
		['01', parse(root).root],
		['1', root + '/../bin'],
		['01', root, 'all'],
		['1', root, 'javascript', 'extra'],
		['1', root, '--help'],
		['70', root, 'native'],
		...['', '0', '००', '71', '७१', '0१', '001', '+1', '1.0', '1;', '1 2', 'ALL', '--help'].map(
			(id) => [id, root],
		),
	])
		assert.throws(() => options(args));
});

test('the extracted script returns one JSON object and rejects an unverified installation', (t) => {
	const root = extract(t);
	const run = (args, code) => {
		const result = spawnSync(process.execPath, [join(root, 'check.mjs'), ...args], {
			encoding: 'utf8',
			windowsHide: true,
		});
		assert.equal(result.status, code);
		assert.equal(result.stderr, '');
		assert.equal(result.stdout.trim().split('\n').length, 1);
		return JSON.parse(result.stdout);
	};
	assert.deepEqual(run(['--check'], 0), { ...version, ok: true, ran: false, examples: 70 });
	assert.deepEqual(run(['71', root], 1), { ...version, ok: false, stage: 'arguments' });
	mkdirSync(join(root, 'metadata'));
	writeFileSync(join(root, 'metadata', 'inventory.json'), '{"files":[]}');
	assert.deepEqual(run(['1', root], 1), { ...version, ok: false, stage: 'distribution' });
});

test('case, manifest, source and package changes stop before checking the installation', (t) => {
	const root = extract(t);
	const failure = { ...version, ok: false, stage: 'examples' };
	for (const name of [
		'cases.jsonl',
		'manifest-pins.json',
		'math-lab/zryna.package.json',
		'measure-lab/zryna.lock.json',
		'measure-lab/src/fit.zry',
	]) {
		const path = join(root, name);
		const data = files.get(name);
		const changed = Buffer.from(data);
		changed[0] ^= 1;
		writeFileSync(path, changed);
		assert.deepEqual(main(['01', root], root), failure);
		writeFileSync(path, data);
	}
	const source = join(root, 'math-lab', 'src', 'add.zry');
	linkSync(source, join(root, 'alias.zry'));
	assert.deepEqual(main(['--check'], root), failure);
	unlinkSync(source);
	assert.deepEqual(main(['--check'], root), failure);
});

test('all 140 invocations match the practice guide and require exact typed responses', (t) => {
	const { rows, sources, pins } = lessons(extract(t));
	assert.equal(rows.length, 70);
	assert.equal(sources.size, 24);
	assert.deepEqual(
		Object.keys(pins),
		rows.map((r) => r.name),
	);
	const seen = new Set();
	for (const row of rows) {
		assert.deepEqual(Object.keys(pins[row.name]), ['javascript', 'webassembly']);
		for (const target of ['javascript', 'webassembly']) {
			const pin = pins[row.name][target];
			assert.match(pin, /^[0-9a-f]{64}$/);
			seen.add(pin);
			const { args } = invocation(row, target);
			assert.equal(['zryna', ...args].join(' '), instruction(row, target, 1).command);
			const reply = sample(row, target);
			assert.deepEqual(checkResponse(row, target, reply), row.expected);
			for (const patch of [
				{ ok: false },
				{ manifest: 'elsewhere' },
				{ diagnostics: [{}] },
				{ results: [] },
				{ extra: 1 },
			])
				assert.throws(() => checkResponse(row, target, { ...reply, ...patch }));
			const { value } = reply.results[0].outcome;
			value.type = value.type === 'i32' ? 'bool' : 'i32';
			assert.throws(() => checkResponse(row, target, reply));
			value.type = row.expected.type;
			value.value = value.type === 'i32' ? value.value + 1 : !value.value;
			assert.throws(() => checkResponse(row, target, reply));
		}
	}
	assert.equal(seen.size, 140);
});

test('a matching answer also needs the expected manifest and emitted bytes', (t) => {
	const { rows, sources } = lessons(extract(t));
	const row = rows[0],
		target = 'webassembly';
	const workspace = makeWorkspace();
	t.after(() => rmSync(workspace.folder, { recursive: true, force: true }));
	stageSources(workspace, sources);
	const reply = sample(row, target);
	const { artifact, manifest } = invocation(row, target);
	const receipt = join(workspace.work, row.project, manifest);
	const output = join(dirname(receipt), artifact);
	const bytes = Buffer.from('fixture');
	const record = JSON.stringify({
		artifacts: [{ path: artifact, sha256: sha(bytes), bytes: bytes.length }],
		results: [{ target, outcome: { kind: 'returned', ...row.expected } }],
	});
	const pin = sha(record);
	const run = () => checkOne(row, target, pin, workspace, reply);
	mkdirSync(dirname(output), { recursive: true });
	writeFileSync(receipt, record + ' ');
	assert.throws(run);
	writeFileSync(receipt, record);
	assert.throws(run);
	writeFileSync(output, 'changed');
	assert.throws(run);
	writeFileSync(output, bytes);
	const checked = run();
	assert.equal(checked.manifestSha256, pin);
	assert.equal(checked.artifactSha256, sha(bytes));
	assert.deepEqual(checked.actual, row.expected);
	tidy(workspace);
	assert(!existsSync(workspace.folder));
});

test('cleanup leaves a changed workspace intact, including unrelated entries', (t) => {
	const { sources } = lessons(extract(t));
	const workspace = makeWorkspace();
	t.after(() => rmSync(workspace.folder, { recursive: true, force: true }));
	stageSources(workspace, sources);
	const extra = join(workspace.scratch, 'unrelated');
	writeFileSync(extra, 'keep');
	assert.throws(() => tidy(workspace));
	assert.equal(readFileSync(extra, 'utf8'), 'keep');
	unlinkSync(extra);
	const file = join(workspace.work, 'math-lab', 'src', 'add.zry');
	writeFileSync(file, 'changed');
	assert.throws(() => tidy(workspace));
	assert.equal(readFileSync(file, 'utf8'), 'changed');
	for (const name of sources.keys()) assert(existsSync(join(workspace.work, name)));
});
