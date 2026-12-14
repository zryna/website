import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Ajv from 'ajv';
import { parseMeasurement } from '../../public/labs/readings/controls.js';
import { createSolver, maxLength } from '../../public/labs/readings/solver.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';
import { archive } from '../../tools/docs/math/archive.mjs';
import { download, filesForDownload, pack } from '../../tools/docs/readings/pack.mjs';

const read = (path) => readFile(new URL('../../' + path, import.meta.url));
const hash = (bytes, encoding = 'hex') => createHash('sha256').update(bytes).digest(encoding);
const [files, zip, guide] = await Promise.all([
	filesForDownload(),
	read('public/' + download),
	read('src/content/docs/guides/readings.mdx').then((b) => b.toString()),
]);
const text = (name) => files.get(name).toString();
const solve = await createSolver((name) => files.get(name));
const request = { op: 'fit', t1: 1, h1: 3, t2: 2, h2: 7, at: 3 };
const line = JSON.stringify(request);
const query = (changes) => solve(JSON.stringify({ ...request, ...changes }));
const validate = new Ajv().compile(JSON.parse(text('request.schema.json')));
const wasm = 'fit-04af0dbb.wasm';

test('browser fields preserve exact half-centimetres in both scripts', () => {
	for (const [value, result] of [
		['0', 0],
		['०', 0],
		[' २० ', 20],
		['1.5', null],
		['-1', null],
		['21', null],
	]) {
		assert.equal(parseMeasurement(value, false), result);
	}
	for (const [value, result] of [
		['−१.५', -3],
		['३.५', 7],
		['0.0', 0],
		['1500', 3000],
		['-1500.0', -3000],
	]) {
		assert.equal(parseMeasurement(value, true), result);
	}
	for (const value of [
		'',
		'+',
		'1e2',
		'0.25',
		'-1500.5',
		'1501',
		'1.5000000000000001',
		'3,5',
		'0x10',
	]) {
		assert.equal(parseMeasurement(value, true), null);
	}
});

test('module and source identities match the published guide', async () => {
	const expected = {
		'fit.zry': '0eacf5a4d9c9b03882e93d320a97fdedb5ee2bd57e19132dd356a296aee68293',
		'fraction.zry': '75bc99c96663f15a98e08dec3c9c4e534496831742cae4ae638fc38a469f72a0',
		[wasm]: '04af0dbb8feab981ac73a5117957b867754d864979ab1a45294adb86e761e5ec',
	};
	for (const [name, digest] of Object.entries(expected)) {
		assert.equal(hash(files.get(name)), digest);
		assert(guide.includes(digest));
	}
	const bytes = files.get(wasm);
	const module = await WebAssembly.compile(bytes);
	assert.deepEqual(WebAssembly.Module.imports(module), []);
	assert.equal(WebAssembly.Module.exports(module).length, 7);
	const changed = Buffer.from(bytes);
	changed[changed.length - 1] ^= 1;
	for (const bad of [changed, bytes.subarray(0, -1), Buffer.concat([bytes, Buffer.of(0)])]) {
		await assert.rejects(createSolver(() => bad));
	}
});

test('all time pairs handle repeated readings, origin conflicts and exact substitution', () => {
	const positions = [-3000, -1, 0, 7, 3000];
	for (let t1 = 0; t1 <= 20; t1++)
		for (let t2 = 0; t2 <= 20; t2++)
			for (const h1 of positions)
				for (const h2 of positions) {
					const at = (t1 * 7 + t2 * 2) % 21;
					const answer = query({ t1, h1, t2, h2, at });
					const observations = new Map([
						[0, 0],
						[t1, h1],
						[t2, h2],
					]);
					const matches =
						observations.get(0) === 0 && observations.get(t1) === h1 && observations.get(t2) === h2;
					if (!matches || observations.size < 3) {
						assert.deepEqual(answer, { ok: true, op: 'fit', status: matches ? 'many' : 'none' });
						continue;
					}
					assert.equal(answer.status, 'one');
					assert.equal(answer.at, at);
					const { velocityCmPerSecond: v, accelerationCmPerSecond2: a, positionCm: x } = answer;
					// Lagrange interpolation at 0, t1, t2 gives a separate expression for the prediction.
					const d = 2 * t1 * t2 * (t2 - t1);
					const n = at * (h1 * t2 * (t2 - at) + h2 * t1 * (at - t1));
					assert(x.n * d === x.d * n);
					assert(a.n * t1 * t2 * (t2 - t1) === a.d * (h2 * t1 - h1 * t2));
					assert(2 * v.n * t1 * a.d === v.d * (h1 * a.d - t1 * t1 * a.n));
				}
});

test('simulation changes its velocity by the same amount every second', () => {
	for (const [t1, h1, t2, h2] of [
		[1, 3, 2, 7],
		[1, -6, 3, -6],
		[3, 4, 7, -2],
		[20, 3000, 19, -3000],
	]) {
		const points = Array.from({ length: 21 }, (_, at) => query({ t1, h1, t2, h2, at }));
		const a = points[0].accelerationCmPerSecond2;
		for (let t = 1; t < 20; t++) {
			const [x, y, z] = points.slice(t - 1, t + 2).map((p) => p.positionCm);
			assert(
				(z.n * x.d * y.d - 2 * y.n * x.d * z.d + x.n * y.d * z.d) * a.d === a.n * x.d * y.d * z.d,
			);
		}
	}
});

test('input validation rejects invalid structure, duplicate fields and rounded numbers', () => {
	assert.equal(solve(line.padEnd(maxLength)).status, 'one');
	for (const [raw, code] of [
		[line.padEnd(maxLength + 1), 'length'],
		['[]', 'shape'],
		['{', 'syntax'],
		[line + '\n', 'syntax'],
		[line.replace('"op"', '"\\u006fp"'), 'syntax'],
		[line.replace('{', '{"h1":3,'), 'duplicate'],
		[line.replace('{', '{"__proto__":3,'), 'unexpected'],
		[line.replace('fit', 'other'), 'operation'],
		...['1.0', '-0', '2e0', '1.00000000000000001', 'false', '{}', '[1]', '"3"'].map((n) => [
			line.replace('"h1":3', '"h1":' + n),
			'integer',
		]),
	]) {
		const result = solve(raw);
		assert.equal(result.ok, false, raw);
		assert.equal(result.error.code, code, raw);
	}
	for (const field of ['t1', 't2', 'h1', 'h2', 'at']) {
		const missing = { ...request };
		delete missing[field];
		assert(!validate(missing));
		assert.deepEqual(solve(JSON.stringify(missing)).error, { code: 'missing', field });
		for (const n of field.startsWith('h') ? [-3001, 3001] : [-1, 21]) {
			const input = { ...request, [field]: n };
			assert(!validate(input));
			assert.deepEqual(solve(JSON.stringify(input)).error, { code: 'range', field });
		}
	}
});

test('the client accepts all documented records and resumes after invalid input', async (t) => {
	const samples = text('requests.jsonl').trim().split('\n');
	assert.equal(samples.length, 11);
	for (const sample of samples) assert(validate(JSON.parse(sample)));
	const expected = text('expected.jsonl');
	assert.equal(samples.map((r) => JSON.stringify(solve(r)) + '\n').join(''), expected);
	const dir = await mkdtemp(join(tmpdir(), 'zryna-readings-'));
	t.after(() => rm(dir, { force: true, recursive: true }));
	await Promise.all([...files].map(([name, data]) => writeFile(join(dir, name), data)));
	const run = (input) =>
		spawnSync(process.execPath, ['solve.mjs'], {
			cwd: dir,
			input,
			encoding: 'utf8',
			timeout: 15000,
		});
	const good = run(samples.join('\r\n'));
	assert.equal(good.status, 0, good.stderr);
	assert.equal(good.stdout, expected);
	const mixed = run('x'.repeat(100000) + '\n' + line + '\n');
	assert.equal(mixed.status, 1);
	assert.equal(
		mixed.stdout,
		JSON.stringify(solve(null)) + '\n' + JSON.stringify(solve(line)) + '\n',
	);
	await writeFile(join(dir, wasm), Buffer.of(0));
	const bad = run(line);
	assert.equal(bad.status, 2);
	assert.equal(bad.stdout, '');
});

test('the ZIP is reproducible and contains a single local, hash-bound lesson', async () => {
	assert.equal(download, 'labs/readings/zryna-readings-v1.zip');
	assert(guide.includes(hash(zip)));
	assert.deepEqual(await pack(), zip);
	assert.deepEqual(archive(new Map([...files].reverse()), 'Zryna-Readings'), zip);
	assert.throws(() => archive(files, '../escape'));
	assert.equal(files.size, 14);
	const sums = [...files.keys()]
		.sort()
		.filter((n) => n !== 'SHA256SUMS')
		.map((n) => hash(files.get(n)) + '  ' + n + '\n');
	assert.equal(text('SHA256SUMS'), sums.join(''));
	const page = text('learn.html');
	for (const name of ['script', 'style']) {
		const blocks = [
			...page.matchAll(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>', 'gi')),
		];
		assert.equal(blocks.length, 1);
		assert(page.includes("'sha256-" + hash(blocks[0][1], 'base64') + "'"));
	}
	assert(page.includes("connect-src 'none'"));
	assert(page.includes(files.get(wasm).toString('base64')));
	assert(page.includes(text('solver.js')));
	assert(!/\b(?:src|href)=|fetch\s*\(|\bimport\s*\(/i.test(page));
});

test('the guide must keep the single verified download and readable fallback', () => {
	const route = '/guides/readings/';
	const body =
		'<main>Find velocity and acceleration Zryna-Readings/learn.html 2v + a = 3 हिंदी में हल node solve.mjs 41c36fef ' +
		['fit.zry', 'fraction.zry', wasm].map((n) => hash(files.get(n))).join(' ') +
		' ' +
		hash(zip) +
		'<div id="readings-load">JavaScript and WebAssembly</div><a href="/' +
		download +
		'" download>ZIP</a></main>';
	verifyContent(route, body);
	for (const bad of [
		body.replace(' download>', '>'),
		body.replace(download, 'wrong.zip'),
		body.replace(hash(zip), '0'.repeat(64)),
		body.replace('readings-load', 'detached'),
		body.replace('हिंदी में हल', ''),
		body + body,
	])
		assert.throws(() => verifyContent(route, bad));
});
