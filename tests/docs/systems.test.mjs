import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Ajv from 'ajv';
import { createSolver, maxLength } from '../../public/labs/systems/solver.js';
import { download, filesForDownload, pack } from '../../tools/docs/systems/pack.mjs';
import { describe } from '../../tools/docs/systems/catalog.mjs';
import { createHandler } from '../../tools/docs/local-tools/protocol.mjs';
import { archive } from '../../tools/docs/math/archive.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const [files, zip, guide] = await Promise.all([
	filesForDownload(),
	pack(),
	readFile('src/content/docs/guides/systems.mdx', 'utf8'),
]);
const text = (name) => files.get(name).toString('utf8');
const lines = (name) => text(name).trimEnd().split('\n');
const hash = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
const wasm = 'system-cfc65029.wasm';
const inputs = lines('requests.jsonl');
const results = lines('expected.jsonl').map((x) => JSON.parse(x));
const schema = JSON.parse(text('request.schema.json'));
const solve = await createSolver((name) => files.get(name));
const query = (a, b, c, d, e, f) => JSON.stringify({ op: 'system', a, b, c, d, e, f });
const run = (...args) => solve(query(...args));

test('all reference answers are exact and reversing the two equations preserves the solution set', () => {
	const validate = new Ajv({ strict: true }).compile(schema);
	assert.equal(inputs.length, 20);
	assert.equal(results.length, 20);
	for (const [i, line] of inputs.entries()) {
		const input = JSON.parse(line);
		assert(validate(input));
		const { a, b, c, d, e, f } = input;
		const answer = solve(line);
		assert.deepEqual(answer, results[i]);
		const other = run(d, e, f, a, b, c);
		assert.equal(other.status, answer.status);
		if (answer.status !== 'line') assert.deepEqual(answer, other);
		else {
			const u = answer.constraint,
				v = other.constraint;
			assert(u.a || u.b);
			assert(v.a || v.b);
			for (const [p, q] of [
				['a', 'b'],
				['a', 'c'],
				['b', 'c'],
			])
				assert(u[p] * v[q] === u[q] * v[p]);
		}
	}
	assert.deepEqual(results[0].x, { n: 20, d: 1 });
	assert.deepEqual(results[0].y, { n: 10, d: 1 });
	assert.deepEqual(results[1].x, { n: 5, d: 4 });
	assert.deepEqual(results[1].y, { n: 1, d: 2 });
	assert.deepEqual(run(2, 1, 50, 1, 2, 41), {
		ok: true,
		op: 'system',
		status: 'one',
		x: { n: 59, d: 3 },
		y: { n: 32, d: 3 },
	});
});

test('every small six-input system agrees with elimination and independent substitutions', () => {
	const values = [-2, -1, 0, 1, 2];
	const kinds = { one: 0, line: 0, none: 0, all: 0 };
	for (const a of values)
		for (const b of values)
			for (const c of values)
				for (const d of values)
					for (const e of values)
						for (const f of values) {
							const result = run(a, b, c, d, e, f);
							assert(result.ok);
							const { status, x, y } = result;
							kinds[status]++;
							if (a * e !== b * d) {
								assert.equal(status, 'one');
								for (const [A, B, C] of [
									[a, b, c],
									[d, e, f],
								]) {
									assert(A * x.n * y.d + B * y.n * x.d === C * x.d * y.d);
								}
								for (const { n, d } of [x, y]) {
									assert(d > 0);
									for (let k = 2; k <= d; k++) assert(n % k !== 0 || d % k !== 0);
								}
							} else if (!a && !b && !d && !e) assert.equal(status, c || f ? 'none' : 'all');
							else {
								// One axis intercept on the first genuine line must satisfy the other equation.
								const [u, v, w] = a || b ? [a, b, c] : [d, e, f];
								const pair = u ? [w, 0, u] : [0, w, v];
								const accepts = (A, B, C) => A * pair[0] + B * pair[1] === C * pair[2];
								assert.equal(status, accepts(a, b, c) && accepts(d, e, f) ? 'line' : 'none');
								assert.equal(result.x, undefined);
								assert.equal(result.y, undefined);
							}
						}
	assert.equal(kinds.all, 1);
	assert(Object.values(kinds).every((n) => n > 0));
	assert.equal(
		Object.values(kinds).reduce((a, b) => a + b),
		15625,
	);
});

test('near-parallel rows, maximum differences and invalid inputs have distinct outcomes', async () => {
	const validate = new Ajv().compile(schema);
	const model = new WebAssembly.Instance(await WebAssembly.compile(files.get(wasm))).exports;
	const large = run(32767, 32766, 32767, 32766, 32765, -32767);
	assert.deepEqual(large.x, { n: -2147254277, d: 1 });
	assert.deepEqual(large.y, { n: 2147319811, d: 1 });
	const max = run(32767, 32767, 1, 32767, -32767, 0);
	assert.deepEqual(max.x, { n: 1, d: 65534 });
	assert.deepEqual(max.y, { n: 1, d: 65534 });
	const wide = run(32767, 32766, -32766, -32765, 32767, 32764);
	assert(wide.x.d > 1000000 && wide.y.d > 1000000);
	for (const n of [-2147483648, -32768, 32768, 2147483647]) {
		for (let i = 0; i < 6; i++) {
			const row = [2, 1, 50, 1, 2, 40];
			row[i] = n;
			assert.deepEqual(run(...row), { ok: false, error: { code: 'range', field: 'abcdef'[i] } });
			assert.equal(model.systemStatus(...row), -1);
			assert(!validate(JSON.parse(query(...row))));
		}
	}
	for (const row of [
		[1, 1, 4, 2, 2, 8],
		[1, 1, 4, 2, 2, 10],
		[0, 0, 0, 0, 0, 0],
		[-32768, 0, 0, 0, 0, 0],
	]) {
		for (const field of ['xNumerator', 'xDenominator', 'yNumerator', 'yDenominator'])
			assert.equal(model[field](...row), 0);
	}
});

test('the client rejects ambiguous, rounded, malformed and oversized input and modified bytes', async () => {
	const line = inputs[0];
	for (const [record, code] of [
		[null, 'length'],
		[line.padEnd(maxLength + 1), 'length'],
		['{', 'syntax'],
		['null', 'shape'],
		['[]', 'shape'],
		[line.replace('system', 'time'), 'operation'],
		[line.replace('2,', '2,"a":2,'), 'duplicate'],
		[line.replace('"a":2,', ''), 'missing'],
		[line.replace('"a":', '"__proto__":'), 'unexpected'],
		[line.replace('"a":', '"\\u0061":'), 'syntax'],
		[line.replace('2,', '२,'), 'syntax'],
	]) {
		assert.equal(solve(record).error.code, code, record);
	}
	for (const token of [
		'1.0000000000000000001',
		'-0',
		'2.0',
		'"2"',
		'2e0',
		'[]',
		'true',
		'{}',
		'null',
	])
		assert.equal(solve(line.replace('2,', token + ',')).error.code, 'integer');
	assert.deepEqual(solve(line.padEnd(maxLength)), results[0]);
	const bytes = Buffer.from(files.get(wasm));
	const copy = await createSolver(() => bytes);
	bytes[bytes.length - 1] ^= 1;
	assert.deepEqual(copy(line), results[0]);
	await assert.rejects(
		createSolver(() => bytes),
		/Cannot verify/,
	);
	await assert.rejects(
		createSolver(() => bytes.subarray(1)),
		/Cannot verify/,
	);
});

test('the local MCP tool returns structured responses with only the applicable fields', () => {
	const tools = describe(schema);
	assert.equal(tools.length, 1);
	const [tool] = tools;
	assert.equal(tool.name, 'zryna_system');
	assert.equal(tool.annotations.readOnlyHint, true);
	assert.equal(tool.annotations.openWorldHint, false);
	const validator = new Ajv({ strict: true });
	const accepts = validator.compile(tool.inputSchema);
	const produces = validator.compile(tool.outputSchema);
	const processLine = createHandler(tools, solve);
	const call = (args) =>
		processLine(
			JSON.stringify({
				jsonrpc: '2.0',
				id: 7,
				method: 'tools/call',
				params: {
					_meta: {
						'io.modelcontextprotocol/protocolVersion': '2026-07-28',
						'io.modelcontextprotocol/clientCapabilities': {},
					},
					name: tool.name,
					arguments: args,
				},
			}),
		).result;
	for (const [i, line] of inputs.entries()) {
		const { op, ...args } = JSON.parse(line);
		assert(accepts(args));
		assert(!accepts({ op, ...args }));
		const answer = call(args);
		assert.equal(answer.isError, false);
		assert(produces(answer.structuredContent));
		assert.deepEqual(answer.structuredContent, results[i]);
		assert.deepEqual(JSON.parse(answer.content[0].text), results[i]);
	}
	assert(!produces({ ...results[0], status: 'all' }));
	assert(!produces({ ...results[1], x: { n: 1, d: 0 } }));
	assert(!produces({ ok: true, op: 'system', status: 'line' }));
	assert.equal(call({}).isError, true);
	assert.equal(call({ a: 1, b: 0, c: 1, d: 0, e: -32768, f: 2 }).isError, true);
});

test('a fresh folder supports both example commands and rejects an altered module', async (t) => {
	const folder = await mkdtemp(join(tmpdir(), 'zryna-systems-'));
	t.after(() => rm(folder, { recursive: true, force: true }));
	await Promise.all(
		[...files].map(([name, bytes]) => writeFile(join(folder, name), bytes, { flag: 'wx' })),
	);
	const start = (name, input) =>
		spawnSync(process.execPath, [join(folder, name)], {
			input,
			cwd: tmpdir(),
			encoding: 'utf8',
			timeout: 15000,
		});
	const result = start('solve.mjs', text('requests.jsonl'));
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, text('expected.jsonl'));
	const mixed = start('solve.mjs', 'x'.repeat(100000) + '\r\n' + inputs[0]);
	assert.equal(mixed.status, 1);
	assert.deepEqual(
		mixed.stdout
			.trim()
			.split('\n')
			.map((s) => JSON.parse(s)),
		[{ ok: false, error: { code: 'length' } }, results[0]],
	);
	const messages = inputs.map((line, i) => {
		const { op, ...args } = JSON.parse(line);
		return JSON.stringify({
			jsonrpc: '2.0',
			id: i + 1,
			method: 'tools/call',
			params: {
				_meta: {
					'io.modelcontextprotocol/protocolVersion': '2026-07-28',
					'io.modelcontextprotocol/clientCapabilities': {},
				},
				name: 'zryna_' + op,
				arguments: args,
			},
		});
	});
	const server = start('serve.mjs', messages.join('\r\n'));
	assert.equal(server.status, 0, server.stderr);
	assert.deepEqual(
		server.stdout
			.trim()
			.split('\n')
			.map((s) => JSON.parse(s).result.structuredContent),
		results,
	);
	await writeFile(join(folder, wasm), Buffer.of(0));
	for (const name of ['solve.mjs', 'serve.mjs']) {
		const broken = start(name, messages[0]);
		assert.equal(broken.status, 2);
		assert.equal(broken.stdout, '');
	}
});

test('the ZIP preserves exact sources, hashes and offline controls', async () => {
	const names =
		'LICENSE NOTICE README.md SHA256SUMS catalog.mjs expected.jsonl fraction.zry learn.html package.json protocol.mjs request.schema.json requests.jsonl serve.mjs solve.mjs solver.js system-cfc65029.wasm system.zry'.split(
			' ',
		);
	assert.deepEqual([...files.keys()].sort(), names);
	assert.equal(download, 'labs/systems/zryna-systems-v1.zip');
	assert.deepEqual(await readFile('public/' + download), zip);
	assert.deepEqual(archive(new Map([...files].reverse()), 'Zryna-Systems'), zip);
	const sums = names
		.filter((n) => n !== 'SHA256SUMS')
		.map((n) => hash(files.get(n)) + '  ' + n + '\n')
		.join('');
	assert.equal(text('SHA256SUMS'), sums);
	const html = text('learn.html');
	assert(html.includes("connect-src 'none'"));
	assert(html.includes(text('solver.js')));
	assert(html.includes(files.get(wasm).toString('base64')));
	assert(!/\b(?:href|src)=|fetch\s*\(|\bimport\s*\(/i.test(html));
	for (const tag of ['style', 'script']) {
		const blocks = [
			...html.matchAll(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi')),
		];
		assert.equal(blocks.length, 1);
		assert(html.includes("'sha256-" + hash(blocks[0][1], 'base64') + "'"));
	}
	for (const digest of [hash(zip), hash(files.get(wasm)), hash(files.get('system.zry'))])
		assert(guide.includes(digest));
	assert(guide.includes(text('system.zry').match(/function determinant[^\n]*\n[^\n]*\n\}/)[0]));
});

test('the published guide needs both languages, source identity, fallback and unique ZIP', () => {
	const route = '/guides/systems/';
	const html =
		'<main>Solve two equations Zryna-Systems/learn.html दो समीकरण, दो दाम 2x + y = 50 systemStatus zryna_system 985bb1fb ' +
		[zip, files.get(wasm), files.get('system.zry')].map((x) => hash(x)).join(' ') +
		'<div id="systems-load">JavaScript and WebAssembly</div><a href="/' +
		download +
		'" download>ZIP</a></main>';
	verifyContent(route, html);
	for (const marker of [
		'दो समीकरण',
		'985bb1fb',
		hash(zip),
		hash(files.get('system.zry')),
		hash(files.get(wasm)),
		download,
		' download>',
		'systems-load',
	]) {
		assert.throws(() => verifyContent(route, html.replace(marker, '')), marker);
	}
	assert.throws(() => verifyContent(route, html + html));
});
