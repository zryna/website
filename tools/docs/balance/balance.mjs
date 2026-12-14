import { readFile } from 'node:fs/promises';
import { createSolver, programs } from './solver.js';
import { balance } from './reader.js';

async function run() {
	const args = process.argv.slice(2);
	if (args.length !== 1 && args.length !== 3) return { ok: false, error: { code: 'usage' } };
	const solve = await createSolver(async (file) => {
		if (!programs.some((item) => item.file === file)) throw new Error('Unknown program');
		return readFile(new URL(file, import.meta.url));
	});
	return balance(solve, ...args).result;
}

try {
	const result = await run();
	console.log(JSON.stringify(result));
	if (!result.ok) process.exitCode = 2;
} catch {
	console.log(JSON.stringify({ ok: false, error: { code: 'verification' } }));
	process.exitCode = 1;
}
