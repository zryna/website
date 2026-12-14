import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Ajv from 'ajv';
import { parseInteger } from '../../public/labs/compute/controls.js';
import { createCalculator, maxLength } from '../../public/labs/compute/engine.js';
import { createSolver as equations } from '../../public/labs/equations/solver.js';
import { createSolver as readings } from '../../public/labs/readings/solver.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';
import { download, filesForDownload, pack } from '../../tools/docs/compute/pack.mjs';
import { archive } from '../../tools/docs/math/archive.mjs';

const read = (path) => readFile(new URL('../../' + path, import.meta.url));
const hash = (bytes, encoding = 'hex') => createHash('sha256').update(bytes).digest(encoding);
const [files, zip, guide] = await Promise.all([
	filesForDownload(),
	read('public/' + download),
	read('src/content/docs/guides/compute.mdx').then((b) => b.toString()),
]);
const text = (name) => files.get(name).toString();
const solve = await createCalculator((name) => files.get(name), equations, readings);
const validate = new Ajv().compile(JSON.parse(text('request.schema.json')));
const samples = text('requests.jsonl').trim().split('\n');
const results = text('expected.jsonl').trim().split('\n');
const wasm = 'linear-f36c003f.wasm';
const min = -2147483648,
	max = 2147483647;

test('entry fields support signed Hindi and ASCII integers without rounding', () => {
	for (const [input, expected] of [
		[' २ ', 2],
		['-३', -3],
		['−२१४७४८३६४८', min],
		['2147483647', max],
		['०', 0],
		['', null],
		['+2', null],
		['-0', null],
		['01', null],
		['1.0', null],
		['2e1', null],
		['२१४७४८३६४८', null],
		['-2147483649', null],
		['0x2', null],
		['1 2', null],
	])
		assert.equal(parseInteger(input), expected, input);
});

test('all eight operations accept their examples and match the reference answers in order', () => {
	assert.equal(samples.length, 32);
	assert.equal(results.length, samples.length);
	const seen = new Set();
	for (const [i, line] of samples.entries()) {
		const request = JSON.parse(line);
		seen.add(request.op);
		assert(validate(request), line);
		assert.deepEqual(solve(line), JSON.parse(results[i]), line);
	}
	assert.deepEqual([...seen].sort(), [
		'addend',
		'evaluate',
		'fit',
		'linear',
		'position',
		'roots',
		'time',
		'velocity',
	]);
});

test('exact signed solutions and guesses match a wide integer oracle across both endpoints', () => {
	const values = [min, min + 1, -65536, -17, -3, -2, -1, 0, 1, 2, 3, 17, 65536, max - 1, max];
	for (const a of values)
		for (const b of values)
			for (const c of values) {
				const delta = BigInt(c) - BigInt(b);
				const step = BigInt(a);
				let status = 'none';
				let value;
				if (!a && b === c) status = 'all';
				if (a && delta % step === 0n) {
					const q = delta / step;
					if (q < min || q > max) status = 'outside';
					else {
						status = 'one';
						value = Number(q);
					}
				}
				const expected = { ok: true, op: 'linear', status };
				if (status === 'one') expected.value = value;
				for (const x of new Set([undefined, min, max, 0, -1, value])) {
					const line = JSON.stringify({ op: 'linear', a, b, c, x });
					const matches = step * BigInt(x ?? 0) === delta;
					assert.deepEqual(
						solve(line),
						x === undefined ? expected : { ...expected, matches },
						line,
					);
				}
			}
});

test('the wrapped addition and exact input have different answers at the boundary', () => {
	assert.deepEqual(solve('{"op":"addend","known":1,"total":-2147483648}'), {
		ok: true,
		op: 'addend',
		status: 'one',
		count: 1,
		values: [max],
		wrapped: true,
	});
	assert.deepEqual(solve('{"op":"linear","a":1,"b":1,"c":-2147483648,"x":2147483647}'), {
		ok: true,
		op: 'linear',
		status: 'outside',
		matches: false,
	});
});

test('reject ambiguous spelling, duplicate dispatch, missing fields and invalid ranges', () => {
	assert.equal(maxLength, 512);
	assert.deepEqual(solve(samples[0].padEnd(maxLength)), solve(samples[0]));
	for (const [line, code] of [
		[samples[0].padEnd(maxLength + 1), 'length'],
		[null, 'length'],
		['[]', 'shape'],
		['{', 'syntax'],
		[samples[0] + '\n', 'syntax'],
		[samples[0].replace('2', '२'), 'syntax'],
		['{"o\\u0070":"linear"}', 'syntax'],
		['{"op":"roots","op":"linear"}', 'duplicate'],
		['{"op":"linear","op":"fit"}', 'duplicate'],
		['{"op":"linear","op":"addend"}', 'duplicate'],
		['{"op":"linear","a":1,"a":1}', 'duplicate'],
		['{"op":"__proto__"}', 'operation'],
		['{"op":"linear","__proto__":2}', 'unexpected'],
		['{"op":"linear","a":2,"b":3}', 'missing'],
		['{"op":"linear","a":-0}', 'integer'],
		['{"op":"linear","a":2e0}', 'integer'],
		['{"op":"linear","a":1.00000000000000000001}', 'integer'],
		['{"op":"linear","a":1,"b":2,"c":4,"x":"2"}', 'integer'],
		['{"op":"fit","t1":0}', 'missing'],
		['{"op":"roots","a":1,"b":2,"c":3,"target":0,"low":7,"high":4}', 'order'],
	]) {
		const result = solve(line);
		assert.equal(result.ok, false, line);
		assert.equal(result.error.code, code, line);
	}
	for (const key of ['a', 'b', 'c', 'x'])
		for (const value of [min - 1, max + 1]) {
			const request = { ...JSON.parse(samples[0]), [key]: value };
			assert(!validate(request));
			assert.deepEqual(solve(JSON.stringify(request)), {
				ok: false,
				error: { code: 'range', field: key },
			});
		}
});

test('a changed byte in any one module prevents initialization', async () => {
	for (const [name, bytes] of files) {
		if (!name.endsWith('.wasm')) continue;
		const other = Buffer.from(bytes);
		other[other.length - 1] ^= 1;
		await assert.rejects(
			createCalculator((f) => (f === name ? other : files.get(f)), equations, readings),
		);
	}
});

test('the extracted command runs mixed batches, bounds lines and fails closed on a damaged module', async (t) => {
	const dir = await mkdtemp(join(tmpdir(), 'zryna-compute-'));
	t.after(() => rm(dir, { force: true, recursive: true }));
	await Promise.all([...files].map(([name, bytes]) => writeFile(join(dir, name), bytes)));
	const run = (input) =>
		spawnSync(process.execPath, ['solve.mjs'], {
			cwd: dir,
			input,
			encoding: 'utf8',
			timeout: 15000,
		});
	const good = run(samples.join('\r\n'));
	assert.equal(good.status, 0, good.stderr);
	assert.equal(good.stdout, text('expected.jsonl'));
	const lines = [samples[0].padEnd(maxLength), 'x'.repeat(100000), samples.at(-1), '', samples[8]];
	const mixed = run(lines.join('\r\n') + '\r\n');
	assert.equal(mixed.status, 1);
	assert.equal(mixed.stdout, lines.map((line) => JSON.stringify(solve(line)) + '\n').join(''));
	await writeFile(join(dir, wasm), Buffer.of(0));
	const bad = run(samples[8]);
	assert.equal(bad.status, 2);
	assert.equal(bad.stdout, '');
});

test('the reproducible download embeds exactly the verified modules, client and offline page', async () => {
	const names = [
		'LICENSE',
		'NOTICE',
		'README.md',
		'SHA256SUMS',
		'equations-0a95f337.wasm',
		'equations.zry',
		'expected.jsonl',
		'fit-04af0dbb.wasm',
		'fit.zry',
		'fraction.zry',
		'learn.html',
		wasm,
		'linear.zry',
		'motion-15275256.wasm',
		'motion.zry',
		'package.json',
		'request.schema.json',
		'requests.jsonl',
		'solve.mjs',
		'solver.js',
	];
	assert.equal(download, 'labs/compute/zryna-compute-v1.zip');
	assert.deepEqual([...files.keys()].sort(), names);
	assert.deepEqual(await pack(), zip);
	assert.deepEqual(archive(new Map([...files].reverse()), 'Zryna-Compute'), zip);
	assert(guide.includes(hash(zip)));
	const sums = names
		.filter((n) => n !== 'SHA256SUMS')
		.map((n) => hash(files.get(n)) + '  ' + n + '\n');
	assert.equal(text('SHA256SUMS'), sums.join(''));
	const html = text('learn.html');
	for (const tag of ['style', 'script']) {
		const blocks = [
			...html.matchAll(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi')),
		];
		assert.equal(blocks.length, 1);
		assert(html.includes("'sha256-" + hash(blocks[0][1], 'base64') + "'"));
	}
	assert(html.includes("connect-src 'none'"));
	assert(html.includes(text('solver.js')));
	assert(!/\b(?:src|href)=|fetch\s*\(|\bimport\s*\(/i.test(html));
	for (const name of names.filter((n) => n.endsWith('.wasm')))
		assert(html.includes(files.get(name).toString('base64')));
});

test('the guide needs its bilingual fallback, measured digests and single offline download', () => {
	const route = '/guides/compute/';
	const html =
		'<main>Solve for an input Zryna-Compute/learn.html 3 × x + 2 = 8 हिंदी में हल node solve.mjs 41c36fef ' +
		['linear.zry', wasm].map((name) => hash(files.get(name))).join(' ') +
		' ' +
		hash(zip) +
		'<div id="compute-load">JavaScript and WebAssembly</div><a href="/' +
		download +
		'" download>ZIP</a></main>';
	verifyContent(route, html);
	for (const bad of [
		html + html,
		html.replace('हिंदी में हल', ''),
		html.replace(download, 'other.zip'),
		html.replace(' download>', '>'),
		html.replace('compute-load', 'detached'),
		html.replace(hash(zip), '0'.repeat(64)),
	])
		assert.throws(() => verifyContent(route, bad));
});
