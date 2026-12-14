import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../../check-bundle.mjs';
import { projectFiles } from '../../projects/pack.mjs';
import { storedZip } from '../../../../public/labs/projects/zip.js';

const root = new URL('../../../../', import.meta.url);
export const download = 'labs/examples/zryna-check-0.2.3.zip';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function kitFiles() {
	const names = ['README.md', 'manifest-pins.json', 'check.mjs'];
	const [files, ...parts] = await Promise.all([
		projectFiles(),
		...names.map((name) =>
			readBoundedRegular(fileURLToPath(new URL(name, import.meta.url)), 65536),
		),
	]);
	files.delete('write.html');
	files.delete('SHA256SUMS');
	names.forEach((name, i) => files.set(name, parts[i]));
	const sums = [...files.keys()]
		.sort()
		.map((name) => sha(files.get(name)) + '  ' + name + '\n')
		.join('');
	files.set('SHA256SUMS', Buffer.from(sums));
	return files;
}

export async function pack() {
	const files = await kitFiles();
	return Buffer.from(
		storedZip(new Map([...files].map(([name, data]) => ['Zryna-Check/' + name, data]))),
	);
}

if (import.meta.main) {
	const zip = await pack();
	await writeFile(new URL('public/' + download, root), zip);
	console.log(sha(zip) + '  ' + download);
}
