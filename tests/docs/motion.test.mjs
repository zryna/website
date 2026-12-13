import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseInteger } from '../../public/labs/motion/lab.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFile(new URL(file, root));
const assets = 'public/labs/motion/';
const moduleName = 'motion-15275256.wasm';
const sourceHash = '09aa0e0366cd89e8f06abca489049c5068150031465b8724c42ac326e332bd1a';
const binaryHash = '15275256f2823ee8a223b5545738ae63e22f6a07d3e3345b3dd3e0c35e2322af';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const moduleBytes = await read(assets + moduleName);
assert.equal(sha256(moduleBytes), binaryHash);
const module = new WebAssembly.Module(moduleBytes);
assert.deepEqual(WebAssembly.Module.imports(module), []);
const program = new WebAssembly.Instance(module).exports;

test('motion lab pins the source, compiler, import-free module and browser loader', async () => {
	const [source, guide, loader] = await Promise.all([
		read(assets + 'main.zry'),
		read('src/content/docs/guides/motion.mdx'),
		read(assets + 'lab.js'),
	]);
	assert.equal(sha256(source), sourceHash);
	assert.doesNotMatch(guide.toString(), /maxlength/i);
	assert.deepEqual(Object.keys(program).sort(), [
		'halfCentimeters',
		'initialVelocity',
		'missingAddend',
		'sumMatches',
	]);
	for (const pin of [
		sourceHash,
		binaryHash,
		moduleName,
		'41c36fef08d2b31b828905ea39cecc9861f720e3',
	])
		assert(guide.includes(pin), pin);
	assert(loader.includes(binaryHash));
	assert(loader.includes(moduleName));
	assert.throws(
		() => verifyContent('/guides/motion/', '<p>unrelated</p>'),
		/required content missing/,
	);
});

test('inputs preserve the full pasted value and reject truncation, coercion and overflow', () => {
	for (const text of ['0', '-1', '-2147483648', '2147483647']) {
		assert.equal(parseInteger(text), Number(text));
	}
	for (const text of [
		'',
		' ',
		' 1',
		'1 ',
		'-0',
		'01',
		'+1',
		'0xff',
		'1e3',
		'3.1',
		'-2147483649',
		'2147483648',
		'-10000000000',
	]) {
		assert.equal(parseInteger(text), null, text);
	}
	assert.equal(parseInteger('60', 0, 60), 60);
	assert.equal(parseInteger('600', 0, 60), null);
	assert.equal(parseInteger('-10', -10, 10), -10);
	assert.equal(parseInteger('-100', -10, 10), null);
});

test('published missing addend checks use signed 32-bit arithmetic', () => {
	for (const [known, total, missing] of [
		[2, 4, 2],
		[7, -3, -10],
		[1, -2147483648, 2147483647],
		[-1, 2147483647, -2147483648],
	]) {
		assert.equal(program.missingAddend(known, total), missing);
		assert.equal(program.sumMatches(known, missing, total), 1);
		assert.equal(program.sumMatches(known, missing + 1, total), 0);
	}
});

test('constant acceleration agrees with the closed form on the entire input grid', () => {
	for (let v = -100; v <= 100; v++) {
		for (let a = -10; a <= 10; a++) {
			for (let t = 0; t <= 60; t++) {
				assert.equal(program.halfCentimeters(v, a, t), 2 * v * t + a * t * t || 0);
			}
		}
	}
});

test('inverse search handles exact hits, gaps, invalid values and non-unique solutions', () => {
	for (const v of [-100, -99, -2, 0, 2, 99, 100]) {
		for (const a of [-10, -1, 0, 1, 10]) {
			for (const t of [1, 2, 4, 15, 60]) {
				const target = 2 * v * t + a * t * t;
				assert.equal(program.initialVelocity(target, a, t), v);
				assert.equal(program.initialVelocity(target + 1, a, t), 101);
			}
		}
	}
	assert.equal(program.initialVelocity(0, 0, 0), 103);
	assert.equal(program.initialVelocity(-1, 0, 0), 101);
	for (const [a, t] of [
		[11, 0],
		[-11, 1],
		[0, -1],
		[0, 61],
	]) {
		assert.equal(program.initialVelocity(0, a, t), 102);
		assert.equal(program.halfCentimeters(0, a, t), 48001);
	}
	for (const v of [-101, 101]) assert.equal(program.halfCentimeters(v, 1, 4), 48001);
});
