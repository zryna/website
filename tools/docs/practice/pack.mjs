import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';
import { readBoundedRegular } from '../check-bundle.mjs';
import { projectFiles } from '../projects/pack.mjs';
import { storedZip } from '../../../public/labs/projects/zip.js';

const root = new URL('../../../', import.meta.url);
const lesson = 'tools/docs/practice/';
const lab = 'public/labs/practice/';
export const download = 'labs/practice/zryna-practice-0.2.3.zip';
const read = async (path) => readBoundedRegular(fileURLToPath(new URL(path, root)), 65536);
const text = async (path) => (await read(path)).toString('utf8');
const sha = (buf, mode = 'hex') => createHash('sha256').update(buf).digest(mode);

export async function buildBook() {
	const files = await projectFiles();
	const examples = files.get('cases.jsonl');
	assert.equal(sha(examples), '73829c7d847e94af22bc1ab56e5ea74f0b14001cefe2d1f63685eaceb18e0825');
	const cases = examples
		.toString()
		.trimEnd()
		.split('\n')
		.map((line) => JSON.parse(line));
	const sources = Object.fromEntries(
		[...files].filter(([name]) => name.endsWith('.zry')).map(([key, v]) => [key, v.toString()]),
	);
	assert.equal(Object.keys(sources).length, 20);
	assert.equal(cases.length, 70);
	const data =
		'export const book = ' + JSON.stringify({ cases, sources }).replaceAll('<', '\\u003c') + ';\n';
	const options = JSON.parse(await text('.prettierrc.json'));
	const module = await format(data, { ...options, parser: 'babel' });
	return { files, data, module };
}

async function page(data) {
	const [template, layout, style, ...modules] = await Promise.all([
		text(lesson + 'practice.html'),
		text('tools/docs/projects/offline.css'),
		text('src/styles/practice.css'),
		...['labels', 'questions', 'results', 'controls', 'lab'].map((name) =>
			text(lab + name + '.js'),
		),
	]);
	const css = layout + '\nmain {max-width:62rem;}\n' + style;
	// Inline only these local dependencies. Keep the same code and exercise data in both editions.
	const script = [data, ...modules]
		.join('\n')
		.replace(
			/^import \{ [a-zA-Z, ]+ \} from '\.\/(?:book|labels|questions|results|controls)\.js';\n/gm,
			'',
		);
	assert.doesNotMatch(script, /^import\s|<\/script/im);
	assert.doesNotMatch(css, /<\/style/i);
	let html = template;
	for (const [pattern, value] of [
		[/@@STYLE_HASH@@/g, sha(css, 'base64')],
		[/@@SCRIPT_HASH@@/g, sha(script, 'base64')],
		[/\s*\/\* practice styles \*\/\s*/g, css],
		[/\s*\/\* practice script \*\/\s*/g, script],
	]) {
		assert.equal(html.match(pattern)?.length, 1);
		html = html.replace(pattern, () => value);
	}
	return Buffer.from(html);
}

export async function pack() {
	const { files, data, module } = await buildBook();
	files.delete('write.html');
	files.delete('SHA256SUMS');
	const [html, readme] = await Promise.all([page(data), read(lesson + 'README.md')]);
	assert(html.length <= 65536, 'Practice page exceeds 64 KiB');
	files.set('practice.html', html);
	files.set('README.md', readme);
	const checks = [...files.keys()]
		.sort()
		.map((n) => sha(files.get(n)) + '  ' + n + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(checks));
	const zip = Buffer.from(
		storedZip(new Map([...files].map(([n, v]) => ['Zryna-Practice/' + n, v]))),
	);
	return { zip, files, module };
}

if (import.meta.main) {
	const { module, zip, files } = await pack();
	await Promise.all([
		writeFile(new URL(lab + 'book.js', root), module),
		writeFile(new URL('public/' + download, root), zip),
	]);
	console.log(files.get('practice.html').length, zip.length, sha(zip), download);
}
