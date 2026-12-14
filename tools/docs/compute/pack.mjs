import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { archive } from '../math/archive.mjs';

const root = new URL('../../../', import.meta.url);
const publicLabs = 'public/labs/';
const lessons = 'tools/docs/';
export const download = 'labs/compute/zryna-compute-v1.zip';
const sha = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
const read = (path) => readBoundedRegular(fileURLToPath(new URL(path, root)), 64 * 1024);
const text = async (path) => (await read(path)).toString('utf8');

async function combinedSchema() {
	const [arithmetic, fit] = await Promise.all([
		text(publicLabs + 'equations/request.schema.json').then(JSON.parse),
		text(lessons + 'readings/request.schema.json').then(JSON.parse),
	]);
	assert.equal(arithmetic.$schema, fit.$schema);
	const signed = { $ref: '#/definitions/i32' };
	const { type, additionalProperties, required, properties } = fit;
	const linear = {
		type: 'object',
		additionalProperties: false,
		required: ['op', 'a', 'b', 'c'],
		properties: { op: { const: 'linear' }, a: signed, b: signed, c: signed, x: signed },
	};
	const schema = {
		...arithmetic,
		title: 'Zryna integer and motion exercises',
		oneOf: [linear, ...arithmetic.oneOf, { type, additionalProperties, required, properties }],
		definitions: {
			...fit.definitions,
			i32: { type: 'integer', minimum: -2147483648, maximum: 2147483647 },
		},
	};
	return Buffer.from(JSON.stringify(schema, null, 2) + '\n');
}

// Keep the two existing solvers in separate scopes so the same code can also run from file URLs.
async function combinedSolver() {
	const [engine, arithmetic, fit] = await Promise.all([
		text(publicLabs + 'compute/engine.js'),
		text(publicLabs + 'equations/solver.js'),
		text(publicLabs + 'readings/solver.js'),
	]);
	function factory(name, source) {
		assert.match(source, /^export async function createSolver\(read\)/m);
		const local = source.replace(/^export (?=(?:const|async function) )/gm, '');
		assert.doesNotMatch(local, /^(?:import|export)\b/m);
		return 'const ' + name + ' = (() => {\n' + local + '\nreturn createSolver;\n})();\n';
	}
	return Buffer.from(
		[
			factory('arithmeticFactory', arithmetic),
			factory('fitFactory', fit),
			engine,
			'export const createSolver = read => createCalculator(read, arithmeticFactory, fitFactory);\n',
		].join('\n'),
	);
}

async function lesson(files) {
	const [template, base, style, controls] = await Promise.all([
		text(lessons + 'compute/lesson.html'),
		text(lessons + 'readings/lesson.css'),
		text('src/styles/compute.css'),
		text(publicLabs + 'compute/controls.js'),
	]);
	const css = base + '\n' + style;
	const modules = Object.fromEntries(
		[...files]
			.filter(([name]) => name.endsWith('.wasm'))
			.map(([name, bytes]) => [name, bytes.toString('base64')]),
	);
	const script = [
		files.get('solver.js').toString('utf8'),
		controls,
		'const encoded = ' + JSON.stringify(modules) + ';',
		"const notice = document.getElementById('compute-load');",
		'try {',
		'const solve = await createSolver(name => Uint8Array.from(atob(encoded[name]), c => c.charCodeAt(0)));',
		"const content = document.createElement('div');",
		"mountCompute(content, solve, location.hash === '#hindi' || navigator.language.startsWith('hi') ? 'hi' : 'en');",
		'notice.replaceWith(content);',
		'} catch {',
		"notice.textContent = 'Cannot verify the calculation. गणना की जाँच पूरी नहीं हुई।';",
		'}',
	].join('\n');
	assert.doesNotMatch(script, /<\/script/i);
	assert.doesNotMatch(css, /<\/style/i);
	let html = template;
	for (const [pattern, value] of [
		[/@@STYLE_HASH@@/g, sha(css, 'base64')],
		[/@@SCRIPT_HASH@@/g, sha(script, 'base64')],
		[/\s*\/\* lesson styles \*\/\s*/g, css],
		[/\s*\/\* lesson script \*\/\s*/g, script],
	]) {
		assert.equal(html.match(pattern)?.length, 1);
		html = html.replace(pattern, () => value);
	}
	return Buffer.from(html);
}

export async function filesForDownload() {
	const inputs = [
		'LICENSE',
		'NOTICE',
		lessons + 'compute/README.md',
		...[
			'motion/main.zry',
			'motion/motion-15275256.wasm',
			'equations/equations.zry',
			'equations/equations-0a95f337.wasm',
			'equations/solve.mjs',
			'readings/fit.zry',
			'readings/fraction.zry',
			'readings/fit-04af0dbb.wasm',
			'compute/linear.zry',
			'compute/linear-f36c003f.wasm',
		].map((name) => publicLabs + name),
	];
	const files = new Map(
		await Promise.all(
			inputs.map(async (path) => [
				path.endsWith('/main.zry') ? 'motion.zry' : path.split('/').at(-1),
				await read(path),
			]),
		),
	);
	assert.equal(files.size, inputs.length);
	for (const name of ['requests.jsonl', 'expected.jsonl']) {
		const parts = await Promise.all(
			[lessons + 'compute/', publicLabs + 'equations/', lessons + 'readings/'].map((base) =>
				read(base + name),
			),
		);
		assert(parts.every((part) => part.at(-1) === 10));
		files.set(name, Buffer.concat(parts));
	}
	files.set('request.schema.json', await combinedSchema());
	files.set('solver.js', await combinedSolver());
	files.set('learn.html', await lesson(files));
	files.set('package.json', Buffer.from('{"private":true,"type":"module"}\n'));
	const sums = [...files.keys()]
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}

export async function pack() {
	return archive(await filesForDownload(), 'Zryna-Compute');
}

if (import.meta.main) {
	const bytes = await pack();
	await writeFile(new URL('public/' + download, root), bytes);
	console.log(sha(bytes) + '  ' + download);
}
