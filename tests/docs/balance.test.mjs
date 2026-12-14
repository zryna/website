import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { balance } from '../../public/labs/balance/reader.js';
import { createSolver, programs } from '../../public/labs/equations/solver.js';
import { archive } from '../../tools/docs/math/archive.mjs';
import { download, filesForDownload, pack } from '../../tools/docs/balance/pack.mjs';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const [files, zip, guide] = await Promise.all([
	filesForDownload(),
	pack(),
	readFile('src/content/docs/guides/balance.mdx', 'utf8'),
]);
const read = (path) => files.get(path).toString('utf8');
const digest = (bytes, encoding = 'hex') => createHash('sha256').update(bytes).digest(encoding);
const solve = await createSolver((name) => files.get(name));
const answer = (...args) => balance(solve, ...args).result;

test('one question gives a reusable request and checks the original expressions', () => {
	const { result, inspect } = balance(solve, '२ + ? = ४', '−३', '३');
	assert.deepEqual(result, {
		ok: true,
		request: { op: 'roots', a: 0, b: 1, c: 0, target: 2, low: -3, high: 3 },
		expanded: { left: [0, 1, 2], right: [0, 0, 4] },
		checked: 7,
		status: 'one',
		count: 1,
		values: [2],
		witnesses: [{ x: 2, left: '4', right: '4', equal: true }],
		linear: { numerator: 2, denominator: 1 },
	});
	assert.deepEqual(inspect(3), { x: 3, left: '5', right: '4', equal: false });
	for (const bad of [-4, 4, 1.2, NaN, '2', null]) assert.throws(() => inspect(bad), RangeError);
	assert.deepEqual(answer('2 + X = 4', -3, 3), result);
	assert.deepEqual(answer('2 + x = 4', -3, 3), result);
	assert.equal(answer('x = 2').checked, 2001);
});

test('grouping, signs, multiplication and squares preserve the order of operations', () => {
	for (const [problem, solutions] of [
		['3(x − 1) = 9', [4]],
		['3 · (x − 1) = 9', [4]],
		['x × x = 4', [-2, 2]],
		['(x-1)(x-3)=0', [1, 3]],
		['x² − ४x = −३', [1, 3]],
		['x(x+1) = 2', [-2, 1]],
		['-(x-1)^2 = -9', [-2, 4]],
		['-x^2=-4', [-2, 2]],
		['(-x)^2=-4', []],
		['x^२ = 4', [-2, 2]],
		['(x + 1)² = 4x', [1]],
		['2 - -x = +4', [2]],
		['x*(x-2) = 0', [0, 2]],
		['x^2 - (x - 1)^2 = 5', [3]],
		['2 + X = 3?', [1]],
		['0003 x − 09 = 0', [3]],
		['+2 = -3 + ?', [5]],
		['x = 0+0', [0]],
	]) {
		const r = answer(problem, -6, 6);
		assert.equal(r.ok, true, problem);
		assert.deepEqual(r.values, solutions, problem);
		assert.deepEqual(
			r.witnesses.map((t) => t.x),
			solutions,
		);
		assert(r.witnesses.every((t) => t.equal && t.left === t.right));
	}
});

test('a repeated root, two endpoints, an identity and no match remain distinct', () => {
	assert.deepEqual(answer('(x-2)²=0', 2, 2).values, [2]);
	assert.deepEqual(answer('x=x', 2, 2).interval, [2, 2]);
	assert.equal(answer('x=x', 2, 2).witnesses.length, 1);
	assert.equal(answer('x² = x', 0, 1).status, 'two');
	const all = answer('2(x+1)=x+X+2', -2, 2);
	assert.equal(all.status, 'all');
	assert.deepEqual(all.interval, [-2, 2]);
	assert.equal(all.count, 5);
	assert.equal(answer('2=2').status, 'all');
	assert.equal(answer('2=3').status, 'none');
	assert.equal(answer('x+1=x+2').status, 'none');
	assert.equal(answer('2x=3').status, 'none');
	assert.deepEqual(answer('6x=-9').linear, { numerator: -3, denominator: 2 });
	assert.deepEqual(answer('-6x=-9').linear, { numerator: 3, denominator: 2 });
	assert.deepEqual(answer('-6x=0').linear, { numerator: 0, denominator: 1 });
	assert.deepEqual(answer('x=4', 5, 6).linear, { numerator: 4, denominator: 1 });
	assert.deepEqual(answer('x^2=4', 0, 2).values, [2]);
});

test('the reader checks exact large integers, both endpoints and signed target edges', () => {
	for (const n of [-1000, 1000]) {
		assert.deepEqual(answer('1000x = ' + 1000 * n).values, [n]);
		assert.deepEqual(answer('x² = 1000000', n, n).values, [n]);
	}
	for (const n of [-2147483648, 2147483647]) assert.equal(answer('x = ' + n).request.target, n);
	const huge = answer('1000000000000x² = 999999999999x² + 1000000');
	assert.deepEqual(huge.values, [-1000, 1000]);
	assert.equal(huge.witnesses[1].right, '1000000000000000000');
	assert.deepEqual(answer('((((( (((x))) )))))=4').values, [4]);
	assert.equal(answer('x=4'.padEnd(128)).ok, true);
	assert.equal(answer('x=1', '0'.repeat(16), '1000').ok, true);
});

test('unsupported notation and exceeded limits return a position before calling the solver', () => {
	const never = () => assert.fail('invalid request reached the solver');
	for (const [text, code, position] of [
		['', 'term', 1],
		['x', 'equal', 2],
		['x==2', 'equal', 3],
		['x=2=3', 'equal', 4],
		['x=', 'term', 3],
		['x=(2', 'close', 5],
		['x=1 2', 'operator', 5],
		['xx=5', 'operator', 2],
		['2x2=1', 'operator', 3],
		['x**2=4', 'term', 3],
		['x^20=1', 'square', 2],
		['x^3=0', 'square', 2],
		['x²²=0', 'square', 3],
		['x²*x=1', 'degree', 3],
		['(x²)²=1', 'degree', 5],
		['x / 2 = 3', 'symbol', 3],
		['x=1.5', 'symbol', 4],
		['x=१e२', 'symbol', 4],
		['x=2\n', 'symbol', 4],
		['?=1\u200b', 'symbol', 4],
		['x=y', 'symbol', 3],
		['f(x)=0', 'symbol', 1],
		['2+? = 4;', 'symbol', 8],
		['x' + ' '.repeat(128), 'length', 129],
		['('.repeat(9) + 'x' + ')'.repeat(9) + '=1', 'depth', 9],
		['1001x=0', 'coefficient', 6],
		['x=2147483648', 'target', 2],
		['x=-2147483649', 'target', 2],
		['1000000000001=x', 'size', 1],
		['(1000000000000+1)=x', 'size', 15],
	]) {
		const { result, inspect } = balance(never, text);
		assert.deepEqual(result, { ok: false, error: { field: 'equation', position, code } }, text);
		assert.equal(inspect, undefined);
	}
	for (const input of [
		null,
		true,
		0.5,
		'',
		'  ',
		'±1',
		'2 2',
		'2.0',
		'1e2',
		1001,
		-1001,
		'0'.repeat(17),
		{},
		[],
	]) {
		const first = balance(never, 'x=0', input, 2).result;
		assert.equal(first.error.field, 'low');
		assert.equal(first.error.code, 'endpoint');
		assert.equal(balance(never, 'x=2', 0, input).result.error.field, 'high');
	}
	assert.equal(balance(never, 'x=0', 1, 0).result.error.code, 'order');
});

test('a closed grid compares every substitution with independently evaluated factors', () => {
	let equations = 0,
		checked = 0;
	for (let i = -3; i <= 3; i++)
		for (let j = -3; j <= 3; j++)
			for (let m = -2; m <= 2; m++)
				for (let t = -3; t <= 3; t++) {
					const question = '(x - (' + i + '))(x - (' + j + ')) = (' + m + ')*x + (' + t + ')';
					const { result, inspect } = balance(solve, question, -10, 10);
					const roots = [];
					for (let x = -10; x <= 10; x++) {
						const l = (x - i) * (x - j),
							r = m * x + t;
						if (l === r) roots.push(x);
						assert.deepEqual(inspect(x), { x, left: String(l), right: String(r), equal: l === r });
						checked++;
					}
					assert.deepEqual(result.values, roots, question);
					equations++;
				}
	assert.equal(equations, 1715);
	assert.equal(checked, 36015);
});

test('missing, extra, unsorted and contradictory answers are withheld', () => {
	for (const change of [
		{ count: 1 },
		{ ok: false },
		{ op: 'time' },
		{ status: 'one' },
		{ values: [] },
		{ values: [2, -2] },
		{ values: [-2, 2, 3] },
		{ values: [-2, 1] },
	]) {
		assert.throws(() => balance((line) => ({ ...solve(line), ...change }), 'x²=4'), /disagree/);
	}
	assert.throws(
		() => balance((line) => ({ ...solve(line), interval: [-999, 1000] }), 'x=x'),
		/disagree/,
	);
	assert.throws(() => balance(() => null, 'x=2'), /disagree/);
});

test('standalone files match the ZIP, inlined code, sources and integrity policy', async () => {
	const names =
		'LICENSE NOTICE README.md SHA256SUMS balance.mjs equations-0a95f337.wasm equations.zry learn.html main.zry motion-15275256.wasm package.json reader.js solve.mjs solver.js'.split(
			' ',
		);
	assert.deepEqual([...files.keys()].sort(), names);
	assert.deepEqual(await readFile('public/' + download), zip);
	assert.deepEqual(archive(new Map([...files].reverse()), 'Zryna-Balance'), zip);
	assert.equal(
		read('SHA256SUMS'),
		names
			.filter((n) => n !== 'SHA256SUMS')
			.map((n) => digest(files.get(n)) + '  ' + n + '\n')
			.join(''),
	);
	const html = read('learn.html');
	assert(html.includes("connect-src 'none'"));
	assert.doesNotMatch(html, /\b(?:href|src)=|\bfetch\s*\(|\bimport\s*\(/i);
	for (const name of ['solver.js', 'reader.js']) assert(html.includes(read(name)));
	for (const p of programs) assert(html.includes(files.get(p.file).toString('base64')));
	for (const tag of ['script', 'style']) {
		const blocks = [
			...html.matchAll(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi')),
		];
		assert.equal(blocks.length, 1);
		assert(html.includes("'sha256-" + digest(blocks[0][1], 'base64') + "'"));
	}
	for (const bytes of [zip, files.get('equations.zry'), files.get(programs[0].file)])
		assert(guide.includes(digest(bytes)));
});

test('the local command distinguishes solutions, usage, input and altered bytes', async (t) => {
	const folder = await mkdtemp(join(tmpdir(), 'zryna-balance-'));
	t.after(() => rm(folder, { recursive: true, force: true }));
	await Promise.all(
		[...files].map(([name, bytes]) => writeFile(join(folder, name), bytes, { flag: 'wx' })),
	);
	const run = (name, args, status, input = '') => {
		const p = spawnSync(process.execPath, [join(folder, name), ...args], {
			cwd: tmpdir(),
			windowsHide: true,
			encoding: 'utf8',
			input,
			timeout: 15000,
		});
		assert.equal(p.status, status, p.stderr);
		assert.equal(p.stderr, '');
		assert.equal(p.stdout.trim().split('\n').length, 1);
		return JSON.parse(p.stdout);
	};
	for (const args of [
		['२ + ? = ४'],
		['x² − ४x = −३', '०', '५'],
		['(x-1)(x-3)=0', '2', '5'],
		['2x=3'],
		['x=x', '-2', '2'],
	]) {
		const row = run('balance.mjs', args, 0);
		assert.deepEqual(row, answer(...args));
		const line = JSON.stringify(row.request);
		assert.deepEqual(run('solve.mjs', [], 0, line + '\n'), solve(line));
	}
	for (const args of [[], ['x=1', '0'], ['x=1', '0', '1', '2']])
		assert.equal(run('balance.mjs', args, 2).error.code, 'usage');
	assert.equal(run('balance.mjs', ['x=1.5'], 2).error.position, 4);
	const file = programs[0].file;
	const damaged = Buffer.from(files.get(file));
	damaged[damaged.length - 1] ^= 1;
	await writeFile(join(folder, file), damaged);
	assert.equal(run('balance.mjs', ['2+x=4'], 1).error.code, 'verification');
});

test('the published guide requires both languages, the offline file and the program identities', () => {
	const route = '/guides/balance/';
	const markers = [
		'Type an equation',
		'2 + ? = 4',
		'हिंदी में हल',
		'२ + ? = ४',
		'Zryna-Balance/learn.html',
		'node balance.mjs',
		'zryna_roots',
		digest(zip),
		digest(files.get('equations.zry')),
		digest(files.get(programs[0].file)),
	];
	const html =
		'<main>' +
		markers.join(' ') +
		'<div id="balance-load">JavaScript and WebAssembly</div><a href="/' +
		download +
		'" download>ZIP</a></main>';
	verifyContent(route, html);
	for (const part of [
		...markers,
		'balance-load',
		'JavaScript and WebAssembly',
		download,
		' download>',
	])
		assert.throws(() => verifyContent(route, html.replace(part, '')), part);
	assert.throws(() => verifyContent(route, html + html));
});
