import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Ajv from 'ajv';
import { describe } from '../../tools/docs/local-tools/catalog.mjs';
import { createHandler } from '../../tools/docs/local-tools/protocol.mjs';
import { download, filesForDownload, pack } from '../../tools/docs/local-tools/pack.mjs';
import { filesForDownload as previous } from '../../tools/docs/compute/pack.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';
import { archive } from '../../tools/docs/math/archive.mjs';

const [files, original, zip] = await Promise.all([filesForDownload(), previous(), pack()]);
const hash = (buf) => createHash('sha256').update(buf).digest('hex');
const source = (name) => files.get(name).toString('utf8');
const parseLines = (bytes) =>
	bytes
		.toString('utf8')
		.trimEnd()
		.split('\n')
		.map((row) => JSON.parse(row));
const input = parseLines(source('requests.jsonl'));
const expected = parseLines(source('expected.jsonl'));
const schema = JSON.parse(source('request.schema.json'));
const tools = describe(schema);
const modern = '2026-07-28';
const prefix = 'io.modelcontextprotocol/';
const meta = (version) => ({
	[prefix + 'protocolVersion']: version,
	[prefix + 'clientCapabilities']: {},
});
const request = (id, method, params = {}) => ({ jsonrpc: '2.0', id, method, params });
const init = (protocolVersion) =>
	request(0, 'initialize', {
		protocolVersion,
		capabilities: {},
		clientInfo: { name: 'exercises', version: '1' },
	});
const initialized = { jsonrpc: '2.0', method: 'notifications/initialized' };
const ask = (handler, message) => handler(JSON.stringify(message));
const noRun = () => assert.fail('unexpected calculation');

test('version discovery, independent request metadata and both handshakes', () => {
	const list = request('list', 'tools/list');
	const discover = request(0, 'server/discover', { _meta: meta(modern) });
	for (const version of ['2025-06-18', '2025-11-25', '2024-11-05']) {
		const processLine = createHandler(tools, noRun);
		assert.equal(ask(processLine, list).error.code, -32602);
		const welcome = ask(processLine, init(version)).result;
		assert.equal(welcome.protocolVersion, version === '2024-11-05' ? '2025-11-25' : version);
		assert.deepEqual(welcome.capabilities, { tools: {} });
		assert.equal(ask(processLine, list).error.code, -32602);
		assert.equal(ask(processLine, initialized), undefined);
		assert.deepEqual(ask(processLine, list).result, { tools });
		assert.equal(ask(processLine, init(version)).error.code, -32602);
		assert.deepEqual(ask(processLine, request(4, 'ping')).result, {});
		const answer = ask(processLine, discover).result;
		assert.deepEqual(answer.supportedVersions, [modern, '2025-11-25', '2025-06-18']);
		assert.deepEqual(answer._meta[prefix + 'serverInfo'], welcome.serverInfo);
		assert.equal(answer.ttlMs, 60000);
		assert.equal(answer.cacheScope, 'private');
	}
	const fresh = createHandler(tools, noRun);
	const discovered = ask(fresh, request('abc', 'tools/list', { _meta: meta(modern) }));
	assert.equal(discovered.id, 'abc');
	assert.deepEqual(discovered.result, {
		resultType: 'complete',
		tools,
		ttlMs: 60000,
		cacheScope: 'private',
	});
	assert.equal(ask(fresh, list).error.code, -32602);
	assert.equal(
		ask(fresh, request(1, 'tools/list', { _meta: { [prefix + 'protocolVersion']: modern } })).error
			.code,
		-32602,
	);
	const incompatible = ask(fresh, request(2, 'tools/list', { _meta: meta('1900-01-01') })).error;
	assert.equal(incompatible.code, -32022);
	assert(incompatible.data.supported.includes(modern));
	assert.equal(incompatible.data.requested, '1900-01-01');
});

test('schemas match every supplied input and result including exact units', () => {
	assert.equal(tools.length, 8);
	assert.equal(input.length, 32);
	const compile = new Ajv({ strict: true });
	const byName = new Map(
		tools.map((tool) => {
			assert.equal(tool.annotations.readOnlyHint, true);
			assert.equal(tool.annotations.openWorldHint, false);
			assert(!Object.hasOwn(tool.inputSchema.properties, 'op'));
			return [
				tool.name,
				{ accept: compile.compile(tool.inputSchema), produce: compile.compile(tool.outputSchema) },
			];
		}),
	);
	const names = new Set();
	for (const [i, row] of input.entries()) {
		const { name, arguments: args } = row.params;
		const { accept, produce } = byName.get(name);
		names.add(name);
		assert(accept(args));
		assert(!accept({ ...args, op: 'time' }));
		const { structuredContent: data, content } = expected[i].result;
		assert.deepEqual(data, JSON.parse(content[0].text));
		assert(produce(data), JSON.stringify(produce.errors));
		assert(!produce({ ...data, ok: false }));
		assert(!produce({ ...data, surplus: 0 }));
	}
	assert.equal(names.size, 8);
	assert(!byName.get('zryna_fit').accept({ t1: 1, h1: 3, t2: 2, h2: 7, at: 21 }));
	assert(!byName.get('zryna_linear').produce({ ok: true, op: 'linear', status: 'one' }));
	assert(!byName.get('zryna_linear').produce({ ok: true, op: 'linear', status: 'none', value: 0 }));
	assert(!byName.get('zryna_linear').accept({ a: 1, b: 2, c: 2147483648 }));
});

test('wire errors, unsupported commands and invalid inputs never invoke the solver', () => {
	const handle = createHandler(tools, noRun);
	assert.equal(handle(null).error.code, -32700);
	for (const line of [
		'',
		'{',
		'{"id":1,"\\u0069d":2}',
		'{"arg":{"n":1,"n":2}}',
		'['.repeat(25) + ']'.repeat(25),
	]) {
		assert.equal(handle(line).error.code, -32700);
	}
	for (const m of [
		[],
		null,
		{},
		request(1.5, 'ping'),
		request(null, 'ping'),
		request(true, 'ping'),
	]) {
		assert.equal(ask(handle, m).error.code, -32600);
	}
	assert.equal(
		ask(handle, { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } }),
		undefined,
	);
	assert.equal(
		ask(handle, { jsonrpc: '2.0', method: 'tools/call', params: input[0].params }),
		undefined,
	);
	const params = { _meta: meta(modern) };
	assert.equal(ask(handle, request(1, 'resources/read', params)).error.code, -32601);
	assert.equal(
		ask(handle, request(1, 'tools/list', { ...params, cursor: 'next' })).error.code,
		-32602,
	);
	for (const name of ['zryna_eval', 'constructor', 'toString', '__proto__']) {
		assert.equal(ask(handle, request(1, 'tools/call', { ...params, name })).error.code, -32602);
	}
	const line = JSON.stringify(input[0]);
	for (const raw of [
		'null',
		'false',
		'[]',
		'{}',
		'"4"',
		'1e0',
		'1.0',
		'-0',
		'1.000000000000000000001',
		'2147483648',
		'-2147483649',
	]) {
		assert.equal(handle(line.replace('"a":1', '"a":' + raw)).result.isError, true, raw);
	}
	for (const extra of ['"op":"fit",', '"__proto__":0,', '"unknown":1,']) {
		assert.equal(handle(line.replace('"a":1', extra + '"a":1')).result.isError, true);
	}
	assert.equal(handle(line.replace('"a":1', '"a":2,"\\u0061":1')).error.code, -32700);
	assert.equal(handle(line.replace('"a":1,', '')).result.isError, true);
});

test('rate limit recovers without hiding requests or changing IDs', () => {
	let now = 0,
		calls = 0;
	const handle = createHandler(
		tools,
		() => {
			calls++;
			return { ok: true };
		},
		() => now,
	);
	for (let i = 0; i < 64; i++)
		assert.equal(ask(handle, { ...input[0], id: i }).result.isError, false);
	const blocked = ask(handle, { ...input[0], id: 'slow' });
	assert.equal(blocked.id, 'slow');
	assert.equal(blocked.result.isError, true);
	assert.equal(calls, 64);
	now = 1000;
	assert.equal(ask(handle, input[0]).result.isError, false);
	assert.equal(calls, 65);
});

async function extract(t) {
	const dir = await mkdtemp(join(tmpdir(), 'zryna-tools-'));
	t.after(() => rm(dir, { recursive: true, force: true }));
	await Promise.all(
		[...files].map(([name, data]) => writeFile(join(dir, name), data, { flag: 'wx' })),
	);
	const run = (data, ...args) =>
		spawnSync(process.execPath, [join(dir, 'serve.mjs'), ...args], {
			cwd: tmpdir(),
			input: data,
			encoding: 'utf8',
			timeout: 15000,
		});
	return { dir, run };
}

test('one process reads a mixed stream, returns exactly 32 answers and recovers at a line boundary', async (t) => {
	const { run } = await extract(t);
	const batch = run(source('requests.jsonl'));
	assert.equal(batch.status, 0, batch.stderr);
	assert.equal(batch.stderr, '');
	assert.equal(batch.stdout, source('expected.jsonl'));
	const demo = run(source('demo.jsonl').trimEnd().replaceAll('\n', '\r\n'));
	assert.equal(demo.status, 0, demo.stderr);
	const results = parseLines(demo.stdout);
	assert.deepEqual(
		results,
		parseLines(source('demo.jsonl')).map(({ id }) => expected[id - 1]),
	);
	assert.equal(results[0].result.structuredContent.matches, true);
	assert.equal(results[1].result.structuredContent.matches, false);
	assert.deepEqual(results[2].result.structuredContent.positionCm, { n: 6, d: 1 });
	const framed = JSON.stringify(input[0]);
	const boundary = framed.padEnd(16384);
	const frames = Buffer.concat([
		Buffer.from(boundary + '\r\n' + boundary + ' \n' + framed.padEnd(100000) + '\r\n'),
		Buffer.of(0xff, 10),
		Buffer.from(
			'{\n' +
				JSON.stringify({ ...input[1], params: { ...input[1].params, arguments: [] } }) +
				'\n' +
				framed,
		),
	]);
	const mixed = run(frames);
	assert.equal(mixed.status, 0, mixed.stderr);
	const rows = parseLines(mixed.stdout);
	assert.equal(rows.length, 7);
	assert.deepEqual(rows[0], expected[0]);
	assert.deepEqual(rows[6], expected[0]);
	for (const row of rows.slice(1, 5)) {
		assert.equal(row.id, null);
		assert.equal(row.error.code, -32700);
	}
	assert.equal(rows[5].error.code, -32602);
	assert.equal(rows[5].id, 2);
});

test('the process rejects arguments and altered modules before writing any answer', async (t) => {
	const { run, dir } = await extract(t);
	function stopped(result) {
		assert.equal(result.status, 2);
		assert.equal(result.stdout, '');
		assert.match(result.stderr, /Local calculations stopped/);
	}
	stopped(run(source('demo.jsonl'), 'other.wasm'));
	const programs = [...files.keys()].filter((name) => name.endsWith('.wasm'));
	assert.equal(programs.length, 4);
	for (const filename of programs) {
		const target = join(dir, filename);
		const changed = Buffer.from(files.get(filename));
		changed[changed.length - 1] ^= 1;
		await writeFile(target, changed);
		stopped(run(source('demo.jsonl')));
		await writeFile(target, files.get(filename));
	}
	assert.equal(run(source('demo.jsonl')).status, 0);
});

test('the reproducible download includes the original programs, runtime and verified examples', async () => {
	const unchanged = [...original.keys()].filter(
		(name) =>
			![
				'learn.html',
				'solve.mjs',
				'SHA256SUMS',
				'README.md',
				'requests.jsonl',
				'expected.jsonl',
			].includes(name),
	);
	for (const name of unchanged) assert.deepEqual(files.get(name), original.get(name));
	const names = [
		...unchanged,
		'SHA256SUMS',
		'README.md',
		'catalog.mjs',
		'protocol.mjs',
		'serve.mjs',
		'demo.jsonl',
		'requests.jsonl',
		'expected.jsonl',
	].sort();
	assert.equal(names.length, 22);
	assert.deepEqual([...files.keys()].sort(), names);
	assert.equal(download, 'labs/compute/zryna-tools-v1.zip');
	assert.deepEqual(archive(new Map([...files].reverse()), 'Zryna-Tools'), zip);
	const [published, guide] = await Promise.all([
		readFile('public/' + download),
		readFile('src/content/docs/guides/local-tools.mdx', 'utf8'),
	]);
	assert.deepEqual(zip, published);
	assert(guide.includes(hash(zip)));
	for (const tool of tools) assert(guide.includes(tool.name), tool.name);
	assert.equal(
		source('SHA256SUMS'),
		names
			.filter((n) => n !== 'SHA256SUMS')
			.map((n) => hash(files.get(n)) + '  ' + n + '\n')
			.join(''),
	);
	const originalInput = parseLines(original.get('requests.jsonl'));
	const originalOutput = parseLines(original.get('expected.jsonl'));
	for (const [i, r] of input.entries()) {
		assert.deepEqual({ op: r.params.name.slice(6), ...r.params.arguments }, originalInput[i]);
		assert.deepEqual(expected[i].result.structuredContent, originalOutput[i]);
	}
});

test('the published guide needs both languages, the measured digest and one download', () => {
	const route = '/guides/local-tools/';
	const html =
		'<main>Local calculation tools स्थानीय गणनाएँ node serve.mjs zryna_linear zryna_fit ' +
		hash(zip) +
		'<a href="/' +
		download +
		'" download>ZIP</a></main>';
	verifyContent(route, html);
	for (const broken of [
		html + html,
		html.replace('स्थानीय गणनाएँ', ''),
		html.replace('zryna_fit', ''),
		html.replace(hash(zip), '0'.repeat(64)),
		html.replace(download, 'other.zip'),
		html.replace(' download>', '>'),
	])
		assert.throws(() => verifyContent(route, broken));
});
