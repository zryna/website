import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { archive } from '../math/archive.mjs';
import { readBoundedRegular } from '../check-bundle.mjs';
import { programs } from '../../../public/labs/equations/solver.js';

const root = new URL('../../../', import.meta.url);
export const download = 'labs/balance/zryna-balance-v1.zip';
const digest = (bytes, encoding = 'hex') => createHash('sha256').update(bytes).digest(encoding);
const read = (path) => readBoundedRegular(fileURLToPath(new URL(path, root)), 64 * 1024);
const text = async (path) => (await read(path)).toString('utf8');

async function makePage(files) {
	const [source, base, design, controls] = await Promise.all([
		text('tools/docs/balance/lesson.html'),
		text('tools/docs/readings/lesson.css'),
		text('src/styles/balance.css'),
		text('public/labs/balance/controls.js'),
	]);
	const css = base.replace('.readings-lab', '.balance-lab') + '\n' + design;
	const encoded = Object.fromEntries(
		programs.map((p) => [p.file, files.get(p.file).toString('base64')]),
	);
	const script = [
		files.get('solver.js').toString('utf8'),
		files.get('reader.js').toString('utf8'),
		controls,
		'const payload = ' + JSON.stringify(encoded) + ';',
		"const notice = document.getElementById('balance-load');",
		'try {',
		'const solve = await createSolver(file => Uint8Array.from(atob(payload[file]), c=>c.charCodeAt(0)));',
		"const content = document.createElement('div');",
		"mountBalance(content, solve, balance, location.hash === '#hindi' || navigator.language.startsWith('hi') ? 'hi' : 'en');",
		'notice.replaceWith(content);',
		'} catch {',
		"notice.textContent = 'Cannot verify the calculation. गणना की पुष्टि नहीं हुई।';",
		'}',
	].join('\n');
	assert.doesNotMatch(script, /<\/script/i);
	assert.doesNotMatch(css, /<\/style/i);
	let html = source;
	for (const [where, fragment] of [
		[/@@STYLE_HASH@@/g, digest(css, 'base64')],
		[/@@SCRIPT_HASH@@/g, digest(script, 'base64')],
		[/\s*\/\* lesson styles \*\/\s*/g, css],
		[/\s*\/\* lesson script \*\/\s*/g, script],
	]) {
		assert.equal(html.match(where)?.length, 1);
		html = html.replace(where, () => fragment);
	}
	return Buffer.from(html);
}

export async function filesForDownload() {
	const paths = [
		'LICENSE',
		'NOTICE',
		'tools/docs/balance/README.md',
		'tools/docs/balance/balance.mjs',
		'public/labs/balance/reader.js',
		'public/labs/equations/solver.js',
		'public/labs/equations/solve.mjs',
		'public/labs/equations/equations.zry',
		'public/labs/equations/equations-0a95f337.wasm',
		'public/labs/motion/main.zry',
		'public/labs/motion/motion-15275256.wasm',
	];
	const files = new Map(
		await Promise.all(paths.map(async (path) => [path.split('/').at(-1), await read(path)])),
	);
	assert.equal(files.size, paths.length);
	for (const p of programs) assert.equal(digest(files.get(p.file)), p.hash);
	files.set('learn.html', await makePage(files));
	files.set('package.json', Buffer.from('{"private":true,"type":"module"}\n'));
	const sums = [...files.keys()]
		.sort()
		.map((name) => digest(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}
export async function pack() {
	const zip = archive(await filesForDownload(), 'Zryna-Balance');
	assert(zip.byteLength < 128 * 1024);
	return zip;
}
if (import.meta.main) {
	const bytes = await pack();
	await writeFile(new URL('public/' + download, root), bytes);
	console.log(digest(bytes) + '  ' + download);
}
