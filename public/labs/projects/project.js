import { storedZip } from './zip.js';

export const starter = [
	'export function missing(',
	'  known: i32,',
	'  total: i32',
	'): i32 {',
	'  return total - known;',
	'}',
	'',
].join('\n');

export const commands = [
	'zryna package resolve first-sum --source-root . --mode update',
	'zryna run src/main.zry --project-root first-sum --profile control-flow-v1 --target webassembly --name first-try --export missing --arg=i32:2 --arg=i32:4 --json',
];

// Count the exact UTF-8 bytes written to the project, including the final line break.
// Only the installed compiler can check and run the source.
export function sourceBytes(text) {
	const lf = text.replace(/\r\n?/g, '\n');
	const data = new TextEncoder().encode(lf.endsWith('\n') ? lf : lf + '\n');
	if (!text.trim()) return { problem: 'empty' };
	if (!text.isWellFormed() || /[\u0000\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text))
		return { problem: 'encoding' };
	if (data.length > 1024) return { problem: 'long', size: data.length };
	return { data, size: data.length };
}

export async function prepareProject(text) {
	const source = sourceBytes(text);
	if (source.problem) throw new Error(source.problem);
	const hash = await crypto.subtle.digest('SHA-256', source.data);
	const sha256 = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('');
	const manifest = {
		compatibility: {
			compiler: '0.2.3',
			profile: 'control-flow-v1',
			targets: ['javascript', 'native-linux-x86_64', 'webassembly'],
		},
		dependencies: [],
		files: [{ path: 'src/main.zry', sha256, size: source.size }],
		format: 'zryna.package.v1',
		name: 'first-sum',
		source: { kind: 'local', locator: 'first-sum', revision: '' },
		version: '0.1.0',
	};
	const inventory = new TextEncoder().encode(JSON.stringify(manifest) + '\n');
	const archive = storedZip(
		new Map([
			['first-sum/src/main.zry', source.data],
			['first-sum/zryna.package.json', inventory],
		]),
	);
	return { archive, sha256 };
}
