import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { storedZip } from '../../../public/labs/projects/zip.js';

const root = new URL('../../../', import.meta.url);
const projects = 'public/tutorial/projects/';
const lab = 'public/labs/projects/';
const lesson = 'tools/docs/projects/';
export const download = 'labs/projects/zryna-projects-0.2.3.zip';
const sha = (bytes, format = 'hex') => createHash('sha256').update(bytes).digest(format);
const read = (path, max = 65536) => readBoundedRegular(fileURLToPath(new URL(path, root)), max);
const text = async (path) => (await read(path)).toString('utf8');

async function offlineEditor() {
	const [template, layout, editor, zip, project, controls, boot] = await Promise.all([
		text(lesson + 'write.html'),
		text(lesson + 'offline.css'),
		text('src/styles/projects.css'),
		text(lab + 'zip.js'),
		text(lab + 'project.js'),
		text(lab + 'controls.js'),
		text(lab + 'lab.js'),
	]);
	const css = layout + '\n' + editor;
	// The same modules run online and offline. Only these three local imports are inlined.
	const script = [zip, project, controls, boot]
		.join('\n')
		.replace("import { storedZip } from './zip.js';", '')
		.replace("import { commands, prepareProject, sourceBytes, starter } from './project.js';", '')
		.replace("import { mountWriter } from './controls.js';", '');
	assert.doesNotMatch(script, /^import\s|<\/script/im);
	assert.doesNotMatch(css, /<\/style/i);
	let html = template;
	for (const [pattern, value] of [
		[/@@STYLE_HASH@@/g, sha(css, 'base64')],
		[/@@SCRIPT_HASH@@/g, sha(script, 'base64')],
		[/\s*\/\* project styles \*\/\s*/g, css],
		[/\s*\/\* project script \*\/\s*/g, script],
	]) {
		assert.equal(html.match(pattern)?.length, 1);
		html = html.replace(pattern, () => value);
	}
	return Buffer.from(html);
}

async function readProject(name) {
	const dir = projects + name + '/';
	const [bytes, lock, entries] = await Promise.all([
		read(dir + 'zryna.package.json'),
		read(dir + 'zryna.lock.json'),
		readdir(new URL(dir + 'src/', root), { withFileTypes: true }),
	]);
	const manifest = JSON.parse(bytes);
	assert.equal(manifest.name, name);
	assert.deepEqual(manifest.source, { kind: 'local', locator: name, revision: '' });
	assert.equal(manifest.compatibility.compiler, '0.2.3');
	assert.equal(manifest.compatibility.profile, 'control-flow-v1');
	assert.deepEqual(manifest.dependencies, []);
	assert.equal(manifest.files.length, entries.length);
	assert(entries.length > 0 && entries.length <= 16 && entries.every((entry) => entry.isFile()));
	assert.deepEqual(
		manifest.files.map((file) => file.path),
		entries.map((e) => 'src/' + e.name).sort(),
	);
	const sources = await Promise.all(
		manifest.files.map(async ({ path, size, sha256 }) => {
			assert.match(path, /^src\/[a-z]+\.zry$/);
			const source = await read(dir + path, 1024);
			assert.equal(source.length, size);
			assert.equal(sha(source), sha256);
			return [name + '/' + path, source];
		}),
	);
	return [[name + '/zryna.package.json', bytes], [name + '/zryna.lock.json', lock], ...sources];
}

export async function projectFiles() {
	const [math, measure, editor, readme, cases, license, notice] = await Promise.all([
		readProject('math-lab'),
		readProject('measure-lab'),
		offlineEditor(),
		read(lesson + 'README.md'),
		read(lesson + 'cases.jsonl'),
		read('LICENSE'),
		read('NOTICE'),
	]);
	const files = new Map([
		...math,
		...measure,
		['write.html', editor],
		['README.md', readme],
		['cases.jsonl', cases],
		['LICENSE', license],
		['NOTICE', notice],
	]);
	const sums = [...files.keys()]
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}

export async function pack() {
	const files = await projectFiles();
	return Buffer.from(
		storedZip(new Map([...files].map(([name, content]) => ['Zryna-Projects/' + name, content]))),
	);
}

if (import.meta.main) {
	const zip = await pack();
	await writeFile(new URL('public/' + download, root), zip);
	console.log(sha(zip) + '  ' + download);
}
