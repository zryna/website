import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { archive } from '../math/archive.mjs';

const root = new URL('../../../', import.meta.url);
const lab = 'public/labs/systems/';
export const download = 'labs/systems/zryna-systems-v1.zip';
const wasm = 'system-cfc65029.wasm';
const sha = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
const read = (relative) => readBoundedRegular(fileURLToPath(new URL(relative, root)), 64 * 1024);
const text = async (path) => (await read(path)).toString('utf8');

async function page(files) {
	const [template, base, style, plot, controls] = await Promise.all([
		text('tools/docs/systems/lesson.html'),
		text('tools/docs/readings/lesson.css'),
		text('src/styles/systems.css'),
		text(lab + 'plot.js'),
		text(lab + 'controls.js'),
	]);
	const css = base.replace('.readings-lab', '.systems-lab') + '\n' + style;
	const script = [
		files.get('solver.js').toString('utf8'),
		plot,
		controls,
		'const encoded = ' + JSON.stringify(files.get(wasm).toString('base64')) + ';',
		"const notice = document.getElementById('systems-load');",
		'try {',
		'const solve = await createSolver(() => Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));',
		"const content = document.createElement('div');",
		"mountSystems(content, solve, drawSystem, navigator.language.startsWith('hi') ? 'hi' : 'en');",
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
	const paths = [
		'LICENSE',
		'NOTICE',
		lab + 'system.zry',
		'public/labs/readings/fraction.zry',
		'tools/docs/local-tools/serve.mjs',
		'tools/docs/local-tools/protocol.mjs',
		'tools/docs/systems/catalog.mjs',
		lab + wasm,
		lab + 'solver.js',
		'public/labs/equations/solve.mjs',
		'tools/docs/systems/README.md',
		'tools/docs/systems/request.schema.json',
		'tools/docs/systems/requests.jsonl',
		'tools/docs/systems/expected.jsonl',
	];
	const files = new Map(
		await Promise.all(paths.map(async (path) => [path.split('/').at(-1), await read(path)])),
	);
	assert.equal(files.size, paths.length);
	files.set('learn.html', await page(files));
	files.set('package.json', Buffer.from('{"private":true,"type":"module"}\n'));
	const sums = [...files.keys()]
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}

export async function pack() {
	return archive(await filesForDownload(), 'Zryna-Systems');
}

if (import.meta.main) {
	const bytes = await pack();
	await writeFile(new URL('public/' + download, root), bytes);
	console.log(sha(bytes) + '  ' + download);
}
