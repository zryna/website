import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { archive } from './archive.mjs';

const root = new URL('../../../', import.meta.url);
const folder = 'public/labs/';
export const download = 'labs/ganit/zryna-math-v1.zip';
const sha = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
const read = (relative) => readBoundedRegular(fileURLToPath(new URL(relative, root)), 64 * 1024);
const lessonSource = ['lesson.html', 'lesson.css', 'explainer.js', 'controls.js'];
const lessonText = async (name) => (await read('tools/docs/math/' + name)).toString('utf8');
const sources = {
	'motion.zry': 'motion/main.zry',
	'equations.zry': 'equations/equations.zry',
	'motion-15275256.wasm': 'motion/motion-15275256.wasm',
	'equations-0a95f337.wasm': 'equations/equations-0a95f337.wasm',
	'solve.mjs': 'equations/solve.mjs',
	'solver.js': 'equations/solver.js',
	'request.schema.json': 'equations/request.schema.json',
	'requests.jsonl': 'equations/requests.jsonl',
	'expected.jsonl': 'equations/expected.jsonl',
};

function replaceOnce(text, pattern, value) {
	assert.equal(text.match(pattern)?.length, 1, 'expected one template location');
	return text.replace(pattern, () => value);
}

export async function lesson(files) {
	const [template, css, explainer, controls] = await Promise.all(lessonSource.map(lessonText));
	const text = (name) => files.get(name).toString('utf8');
	const lines = (name) =>
		text(name)
			.trim()
			.split('\n')
			.map((row) => JSON.parse(row));
	const selected = (ending, encoding) =>
		Object.fromEntries(
			[...files]
				.filter(([name]) => name.endsWith(ending))
				.map(([name, bytes]) => [name, bytes.toString(encoding)]),
		);
	const data = JSON.stringify({
		modules: selected('.wasm', 'base64'),
		source: selected('.zry', 'utf8'),
		questions: lines('requests.jsonl'),
		expected: lines('expected.jsonl'),
	})
		.replaceAll('<', '\\u003c')
		.replaceAll('>', '\\u003e')
		.replaceAll('&', '\\u0026');
	const script = [
		text('solver.js'),
		'const bundled = ' + data + ';',
		explainer,
		controls,
		'mountLesson(bundled, { createSolver, operations }, lessonPresentation());',
	].join('\n');
	assert.doesNotMatch(script, /<\/script/i);
	assert.doesNotMatch(css, /<\/style/i);
	let html = replaceOnce(template, /@@STYLE_HASH@@/g, sha(css, 'base64'));
	html = replaceOnce(html, /@@SCRIPT_HASH@@/g, sha(script, 'base64'));
	html = replaceOnce(html, /\s*\/\* lesson styles \*\/\s*/g, css);
	return Buffer.from(replaceOnce(html, /\s*\/\* lesson script \*\/\s*/g, script));
}

export async function filesForDownload() {
	const files = new Map(
		await Promise.all(
			Object.entries(sources).map(async ([name, path]) => [name, await read(folder + path)]),
		),
	);
	const [page, info, license, notice] = await Promise.all([
		lesson(files),
		lessonText('README.md'),
		read('LICENSE'),
		read('NOTICE'),
	]);
	files.set('learn.html', page);
	files.set('README.md', Buffer.from(info));
	files.set('LICENSE', license);
	files.set('NOTICE', notice);
	files.set('package.json', Buffer.from('{"private":true,"type":"module"}\n'));
	const sums = [...files.keys()]
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}

if (import.meta.main) {
	const bytes = archive(await filesForDownload());
	await writeFile(new URL('public/' + download, root), bytes);
	console.log(sha(bytes) + '  ' + download);
}
