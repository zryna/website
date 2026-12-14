import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { buildBook, download as kitPath } from '../practice/pack.mjs';
import { base, catalog, download, keys } from '../../../public/labs/examples/catalog.js';

const root = new URL('../../../', import.meta.url);
const read = (file, max = 65536) => readBoundedRegular(fileURLToPath(new URL(file, root)), max);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

function plain(topics) {
	const list = topics.map(
		({ title, url, names }) =>
			'- [' +
			title.en +
			'](' +
			url +
			') · ' +
			names[0] +
			' through ' +
			names.at(-1) +
			'. ' +
			title.hi +
			'।',
	);
	return [
		'# Zryna',
		'',
		'> A programming language with an experimental 0.2.3 Developer Preview. These examples use control-flow-v1, typed integer arguments and WebAssembly.',
		'',
		'## Start here',
		'',
		'- [Find a working example](https://zryna.com/guides/examples/) · Search in English or Hindi, inspect the source and save one complete JSON example.',
		'- [Example index](' +
			base +
			'index.json) · Eight topics, 70 examples, SHA-256 and byte sizes. Each topic includes the exact source modules it uses.',
		'- [Complete projects](' +
			download.url +
			') · Verify the download and use the full project folders with both manifests and locks. Run from Zryna-Practice.',
		'- [Run one or all 70 examples](https://zryna.com/guides/examples/#check-one-or-all) · Verify the optional local checker and a separate 0.2.3 release. A successful run reports zryna.example-check.v1 with ok and ran both true, a target, a count and typed results.',
		'- [Install and verify](https://zryna.com/guides/projects/#get-ready) · Installation and project instructions.',
		'- [Developer Preview](https://github.com/zryna/zryna/releases/tag/v0.2.3) · Release files, checksums and limits.',
		'',
		'## Worked examples',
		'',
		...list,
		'',
		'## How to read an example',
		'',
		'Start with addition and example-01. For 2 + x = 4, missingAddend(2, 4) returns i32 2. Check it with sumMatches(2, 2, 4) in example-02.',
		'Read notes before interpreting a value. Addition wraps at the i32 boundary. To solve over the integers, check linearStatus before using linearInput.',
		'Match modules to files to follow imports. Use the full ZIP for execution with the original manifest and lock.',
		'Inspect argv before running a command. Change --name for repeated runs. Compare the target, returned type and value with expected after a successful exit.',
		'',
		'## Further reading',
		'',
		'- [Check the output](https://zryna.com/guides/practice/) · Compare the complete JSON response for a chosen exercise.',
		'- [Type an equation](https://zryna.com/guides/balance/) · Convert a question like 2 + ? = 4 to a roots request. Read integer answers in the chosen interval and check both sides. The offline download includes balance.mjs.',
		'- [Local calculations](https://zryna.com/guides/local-tools/) · Eight fixed calculation tools over standard streams.',
		'- [Tutorial](https://zryna.com/tutorial/) · Lessons for the compiler version listed on each page.',
		'- [Compiler repository](https://github.com/zryna/zryna) · Follow the versioned source and reference for language behavior.',
		'- [Roadmap](https://zryna.com/guides/roadmap/) · Separate published profiles from planned work.',
		'',
	].join('\n');
}

export async function edition() {
	const [topics, book, shipped, zip, style] = await Promise.all([
		catalog(),
		buildBook(),
		read('public/labs/practice/book.js'),
		read('public/' + kitPath, 128 * 1024),
		resolveConfig(fileURLToPath(new URL('public/labs/examples/0.2.3/index.json', root))),
	]);
	assert.equal(sha(zip), download.sha256);
	assert.equal(download.url, 'https://zryna.com/' + kitPath);
	assert.equal(book.module, shipped.toString(), 'Refresh the exercise book first');
	assert.deepEqual(
		topics.map((t) => t.topic),
		keys,
	);
	const json = async (data) =>
		Buffer.from(await format(JSON.stringify(data), { ...style, parser: 'json' }));
	const rows = await Promise.all(
		topics.map(async (group) => {
			const manifest = JSON.parse(book.files.get(group.project + '/zryna.package.json'));
			for (const file of group.files) {
				const actual = book.files.get(group.project + '/' + file.path);
				assert.equal(file.text, actual.toString());
				assert.equal(file.sha256, sha(actual));
				assert.equal(manifest.files.find((f) => f.path === file.path).sha256, file.sha256);
			}
			const name = group.topic + '.json';
			const bytes = await json(group);
			assert(bytes.length <= 65536);
			const names = group.examples.map((ex) => ex.name);
			const exports = [...new Set(group.examples.map((ex) => ex.export))];
			return {
				name,
				bytes,
				record: {
					topic: group.topic,
					title: group.title,
					url: base + name,
					sha256: sha(bytes),
					bytes: bytes.length,
					names,
					exports,
				},
			};
		}),
	);
	const index = {
		format: 'zryna.example-index.v1',
		compiler: '0.2.3',
		profile: 'control-flow-v1',
		target: 'webassembly',
		download,
		topics: rows.map((row) => row.record),
	};
	const parts = new Map(rows.map(({ name, bytes }) => [name, bytes]));
	parts.set('index.json', await json(index));
	return { parts, plain: plain(index.topics) };
}

if (import.meta.main) {
	const { parts, plain } = await edition();
	const dir = new URL('public/labs/examples/0.2.3/', root);
	await mkdir(dir, { recursive: true });
	await Promise.all([
		writeFile(new URL('public/llms.txt', root), plain),
		...[...parts].map(([name, bytes]) => writeFile(new URL(name, dir), bytes)),
	]);
	for (const [name, bytes] of parts) console.log(name, bytes.length, sha(bytes));
}
