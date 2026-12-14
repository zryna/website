import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { describe } from './catalog.mjs';
import { createHandler } from './protocol.mjs';
import { createSolver } from './solver.js';

const limit = 16384;
const read = (file) => readFile(new URL(file, import.meta.url));

async function main() {
	if (process.argv.length !== 2) throw Error('No command-line arguments allowed.');
	const [solve, schema] = await Promise.all([createSolver(read), read('request.schema.json')]);
	const dispatch = createHandler(describe(JSON.parse(schema)), solve);
	const bytes = Buffer.alloc(limit + 1);
	let length = 0;
	const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
	async function send() {
		if (length <= bytes.length && bytes[length - 1] === 13) length--;
		let line = null;
		if (length <= limit) {
			try {
				line = decoder.decode(bytes.subarray(0, length));
			} catch {
				/* malformed frame */
			}
		}
		length = 0;
		const reply = dispatch(line);
		if (reply !== undefined && !process.stdout.write(JSON.stringify(reply) + '\n'))
			await once(process.stdout, 'drain');
	}
	for await (const chunk of process.stdin) {
		for (const n of chunk) {
			if (n === 10) await send();
			else if (length < bytes.length) bytes[length++] = n;
			else length = bytes.length + 1;
		}
	}
	if (length) await send();
}

main().catch(() => {
	console.error('Local calculations stopped. Check the extracted files, Node version and streams.');
	process.exitCode = 2;
});
