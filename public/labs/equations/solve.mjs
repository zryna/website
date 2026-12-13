import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createSolver, maxLength } from './solver.js';

async function main() {
	if (process.argv.length !== 2) {
		console.error('Usage: node solve.mjs < requests.jsonl');
		process.exitCode = 2;
		return;
	}
	const solve = await createSolver((file) => readFile(new URL(file, import.meta.url)));
	const buffer = Buffer.alloc(maxLength + 1);
	let used = 0;
	let count = 0;

	async function respond() {
		if (used <= buffer.length && buffer[used - 1] === 13) used--;
		const line = used > maxLength ? null : buffer.toString('latin1', 0, used);
		const result = solve(line);
		if (!result.ok) process.exitCode = 1;
		if (!process.stdout.write(JSON.stringify(result) + '\n')) await once(process.stdout, 'drain');
		used = 0;
		count++;
	}

	for await (const chunk of process.stdin) {
		for (const byte of chunk) {
			if (byte === 10) await respond();
			else if (used < buffer.length) buffer[used++] = byte;
			else used = buffer.length + 1;
		}
	}
	if (used || !count) await respond();
}

main().catch(() => {
	console.error(
		'Unable to process this batch. Check the module files and the input and output streams.',
	);
	process.exitCode = 2;
});
