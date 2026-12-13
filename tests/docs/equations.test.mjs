import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Ajv from 'ajv';
import { describe, plotData, presets } from '../../public/labs/equations/lab.js';
import { createSolver, operations, programs } from '../../public/labs/equations/solver.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const source = new URL('../../public/labs/', import.meta.url);
const read = (name) =>
	readFile(new URL((name.startsWith('motion-') ? 'motion/' : 'equations/') + name, source));
const solve = await createSolver(read);
const query = (request) => solve(JSON.stringify(request));
const guide = await readFile(
	new URL('../../src/content/docs/guides/equations.mdx', import.meta.url),
	'utf8',
);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sourceDigest = '04bd48a1509a373cf5588f7c4a9e61de3075248fda5377c244f63da3a911df03';
const binaryDigest = '0a95f337668e05a2db317694ef1d5b22cf556604e73523d45c757ea0c00f7eef';

test('the example binds its source, exact checkout, module and request contract', async () => {
	const [text, bytes] = await Promise.all([read('equations.zry'), read('equations-0a95f337.wasm')]);
	assert.equal(sha256(text), sourceDigest);
	assert.equal(sha256(bytes), binaryDigest);
	for (const marker of [
		sourceDigest,
		binaryDigest,
		'41c36fef08d2b31b828905ea39cecc9861f720e3',
		'webassembly: i32 2',
	]) {
		assert(guide.includes(marker));
	}
	for (const file of ['solve.mjs', 'solver.js', ...programs.map((p) => p.file)]) {
		assert(guide.includes('/' + file + '" download'));
	}
	assert.doesNotMatch(guide, /maxlength/i);
	assert.throws(
		() => verifyContent('/guides/equations/', '<p>other guide</p>'),
		/required content missing/,
	);
	const stripped = guide.replace(/<div id="eq-load"[^>]*>/, '<div id="eq-load"></div><div>');
	assert.throws(() => verifyContent('/guides/equations/', stripped), /detached fallback/);
	for (const match of guide.matchAll(/```ts\n([^`]+)```/g)) {
		const snippet = match[1].replace(/\s+/g, ' ').trim();
		assert(text.toString().replace(/\s+/g, ' ').includes(snippet));
	}
});

test('both modules reject damaged or swapped bytes before serving requests', async () => {
	for (const { file } of programs) {
		await assert.rejects(
			createSolver(async (name) => {
				const bytes = await read(name);
				if (name === file) bytes[0] ^= 1;
				return bytes;
			}),
		);
		await assert.rejects(createSolver(() => read(file)));
	}
});

test('the five presets include repeated, missing and non-unique inputs', () => {
	const rows = [
		['pair', 'two', [2, 3], 'x = 2 or 3'],
		['double', 'one', [2], 'x = 2'],
		['miss', 'none', [], 'No integer matches'],
		['constant', 'all', [-3, -2, -1, 0, 1, 2, 3], 'All 7 integers match'],
		['cart', 'two', [1, 3], 't = 1 s or 3 s'],
	];
	for (const [id, status, hits, headline] of rows) {
		const q = presets[id];
		assert(guide.includes('data-preset="' + id + '"'));
		const r = query(q);
		assert.equal(r.status, status);
		assert.equal(r.count, hits.length);
		assert.equal(describe(q, r).headline, headline);
		const { points } = plotData(solve, q, r);
		assert.deepEqual(
			points.filter((p) => p.hit).map((p) => p.x),
			hits,
		);
	}
	const q = presets.cart;
	assert.equal(describe(q, query(q)).detail, 'Checked 61 whole seconds. Both give -3 cm.');
	assert.deepEqual(
		plotData(solve, q, query(q)).points.map((p) => p.y),
		[0, -6, -8, -6, 0, 10, 24],
	);
});

test('browsing a seven-point window never shortens the search or loses a distant answer', () => {
	const q = { ...presets.pair, b: 0, c: 0, target: 1000000, low: -1000, high: 1000 };
	const r = query(q);
	assert.deepEqual(r.values, [-1000, 1000]);
	const start = plotData(solve, q, r);
	assert.equal(start.points[0].x, -1000);
	assert.equal(start.outside, 1000);
	const end = plotData(solve, q, r, start.outside);
	assert.equal(end.points.at(-1).x, 1000);
	assert.equal(end.outside, -1000);
	assert.equal(plotData(solve, q, r, 0).points.filter((p) => p.hit).length, 0);
	assert.deepEqual(r, query(q));
	const cart = plotData(solve, presets.cart, query(presets.cart), 54);
	assert.equal(cart.points.at(-1).x, 60);
	assert.equal(cart.outside, 1);
	const single = { ...presets.pair, low: 2, high: 2 };
	assert.deepEqual(plotData(solve, single, query(single)).points, [{ x: 2, y: 0, hit: true }]);
});

test('all small integer equations match an independent expansion, including subintervals', () => {
	for (let a = -2; a <= 2; a++)
		for (let b = -2; b <= 2; b++)
			for (let c = -2; c <= 2; c++) {
				for (let target = -8; target <= 8; target++) {
					for (const [low, high] of [
						[-5, 5],
						[-5, 0],
						[0, 5],
						[0, 0],
					]) {
						const hits = [];
						for (let x = low; x <= high; x++) if (a * x * x + b * x + c === target) hits.push(x);
						const r = query({ op: 'roots', a, b, c, target, low, high });
						assert.equal(r.count, hits.length);
						if (a === 0 && b === 0 && c === target) {
							assert.equal(r.status, 'all');
							assert.deepEqual(r.interval, [low, high]);
						} else assert.deepEqual(r.values, hits);
					}
				}
			}
});

test('extreme coefficients fit signed arithmetic and return codes stay disjoint', async () => {
	const bytes = await read('equations-0a95f337.wasm');
	const { instance } = await WebAssembly.instantiate(bytes, {});
	const f = instance.exports;
	for (const [a, b, c, x, answer] of [
		[1000, 1000, 1000, 1000, 1001001000],
		[-1000, 1000, -1000, -1000, -1001001000],
	]) {
		assert.equal(f.evaluate(a, b, c, x), answer);
		assert.deepEqual(
			query({ op: 'roots', a, b, c, target: answer, low: -1000, high: 1000 }).values,
			[x],
		);
	}
	assert.equal(f.evaluate(1, 0, 0, 1001), 1001001001);
	const valid = [1, 0, 0, -2147483648, -1000, 1000];
	assert.equal(f.firstRoot(...valid), 1001);
	assert.equal(f.lastRoot(...valid), 1001);
	assert.equal(f.rootCount(...valid), 0);
	for (const [index, value] of [
		[0, 1001],
		[1, -1001],
		[2, 1001],
		[4, -1001],
		[5, 1001],
		[4, 1001],
	]) {
		const args = valid.with(index, value);
		assert.equal(f.firstRoot(...args), 1002);
		assert.equal(f.lastRoot(...args), 1002);
		assert.equal(f.rootCount(...args), -1);
	}
	assert.equal(f.rootCount(1, 0, 0, 0, 5, -5), -1);
	assert.deepEqual(
		query({ op: 'roots', a: 0, b: 0, c: 0, target: 0, low: -1000, high: 1000 }).interval,
		[-1000, 1000],
	);
});

test('no solution and an invalid request remain different outcomes', () => {
	for (const n of [
		'1.0',
		'1.00000000000000001',
		'1e0',
		'01',
		'-0',
		'+1',
		'"1"',
		'true',
		'[]',
		'null',
		'2147483648',
	]) {
		assert.equal(solve('{"op":"addend","known":' + n + ',"total":4}').ok, false, n);
	}
	for (const line of [
		'{"op":"addend","known":1,"known":2,"total":4}',
		'{"op":"addend","known":1,"\\u006bnown":2,"total":4}',
		'{"op":"constructor"}',
		'{"op":"addend","known":1,"total":3,"expr":"x"}',
		'{}',
		'null',
		'[]',
		'{"op":"roots"}',
	]) {
		assert.equal(solve(line).ok, false, line);
	}
	assert.equal(query({ ...presets.pair, high: -1 }).error.code, 'order');
	assert.equal(query({ ...presets.cart, initial: -101 }).error.code, 'range');
	assert.equal(query({ ...presets.cart, targetHalfCm: -9 }).status, 'none');
	assert.equal(query({ ...presets.cart, targetHalfCm: -8 }).count, 1);
	assert.equal(query({ op: 'time', initial: 0, acceleration: 0, targetHalfCm: 0 }).count, 61);
});

test('the documented four-file offline batch matches every expected line and recovers after bad data', async (t) => {
	const folder = await mkdtemp(join(tmpdir(), 'integer-examples-'));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const files = ['solve.mjs', 'solver.js', ...programs.map((p) => p.file)];
	await Promise.all(files.map(async (name) => writeFile(join(folder, name), await read(name))));
	const [requests, expected, schema] = await Promise.all(
		['requests.jsonl', 'expected.jsonl', 'request.schema.json'].map(async (f) =>
			(await read(f)).toString(),
		),
	);
	const validate = new Ajv().compile(JSON.parse(schema));
	const names = new Set();
	for (const row of requests.trim().split('\n')) {
		const obj = JSON.parse(row);
		names.add(obj.op);
		assert(validate(obj));
		assert(!validate({ ...obj, extra: 0 }));
		for (const [field, [min, max]] of Object.entries(operations[obj.op])) {
			assert(!validate({ ...obj, [field]: min - 1 }));
			assert(!validate({ ...obj, [field]: max + 1 }));
		}
	}
	assert.deepEqual(names, new Set(Object.keys(operations)));
	const run = (input) =>
		spawnSync(process.execPath, ['solve.mjs'], {
			input,
			encoding: 'utf8',
			cwd: folder,
			timeout: 20000,
		});
	const result = run(requests.replaceAll('\n', '\r\n'));
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, expected);
	const mixed = run('x'.repeat(70000) + '\n\n' + requests.trimEnd());
	assert.equal(mixed.status, 1);
	assert.equal(
		mixed.stdout,
		'{"ok":false,"error":{"code":"length"}}\n{"ok":false,"error":{"code":"syntax"}}\n' + expected,
	);
	await writeFile(join(folder, programs[0].file), 'corrupt');
	const bad = run(requests);
	assert.equal(bad.status, 2);
	assert.equal(bad.stdout, '');
});
