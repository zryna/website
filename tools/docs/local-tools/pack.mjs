import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { filesForDownload as calculations } from '../compute/pack.mjs';
import { archive } from '../math/archive.mjs';

export const download = 'labs/compute/zryna-tools-v1.zip';
const hash = (data) => createHash('sha256').update(data).digest('hex');
const lines = (data) =>
	data
		.toString('utf8')
		.trimEnd()
		.split('\n')
		.map((line) => JSON.parse(line));
const encode = (rows) => Buffer.from(rows.map((row) => JSON.stringify(row) + '\n').join(''));

function examples(files) {
	const questions = lines(files.get('requests.jsonl'));
	const answers = lines(files.get('expected.jsonl'));
	assert.equal(questions.length, 32);
	assert.equal(answers.length, questions.length);
	const requests = questions.map(({ op, ...args }, index) => {
		assert(answers[index].op === op && answers[index].ok);
		return {
			jsonrpc: '2.0',
			id: index + 1,
			method: 'tools/call',
			params: {
				_meta: {
					'io.modelcontextprotocol/protocolVersion': '2026-07-28',
					'io.modelcontextprotocol/clientCapabilities': {},
				},
				name: 'zryna_' + op,
				arguments: args,
			},
		};
	});
	const output = answers.map((value, index) => ({
		jsonrpc: '2.0',
		id: index + 1,
		result: {
			resultType: 'complete',
			content: [{ type: 'text', text: JSON.stringify(value) }],
			structuredContent: value,
			isError: false,
		},
	}));
	files.set('requests.jsonl', encode(requests));
	files.set('expected.jsonl', encode(output));
	const fit = requests.find((r) => r.params.name === 'zryna_fit');
	assert.deepEqual(fit.params.arguments, { t1: 1, h1: 3, t2: 2, h2: 7, at: 3 });
	files.set('demo.jsonl', encode([requests[0], requests[1], fit]));
}

export async function filesForDownload() {
	const files = await calculations();
	for (const name of ['learn.html', 'solve.mjs', 'SHA256SUMS', 'README.md'])
		assert(files.delete(name));
	const named = await Promise.all(
		['README.md', 'serve.mjs', 'protocol.mjs', 'catalog.mjs'].map(async (name) => [
			name,
			await readBoundedRegular(fileURLToPath(new URL(name, import.meta.url)), 64 * 1024),
		]),
	);
	for (const [name, data] of named) files.set(name, data);
	examples(files);
	files.set(
		'SHA256SUMS',
		Buffer.from(
			[...files.keys()]
				.sort()
				.map((name) => hash(files.get(name)) + '  ' + name + '\n')
				.join(''),
		),
	);
	return files;
}

export async function pack() {
	return archive(await filesForDownload(), 'Zryna-Tools');
}

if (import.meta.main) {
	const zip = await pack();
	await writeFile(new URL('../../../public/' + download, import.meta.url), zip);
	console.log(hash(zip) + '  ' + download);
}
