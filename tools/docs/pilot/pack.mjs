import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readBoundedRegular } from '../check-bundle.mjs';
import { storedZip } from '../../../public/labs/projects/zip.js';

export const download = 'labs/pilot/zryna-pilot-v1.zip';

export async function pack() {
	const files = new Map();
	// Keep the download limited to instructions and blank forms.
	for (const name of ['README.md', 'README-hi.md', 'linux-receipt.md', 'windows-receipt.md']) {
		const path = fileURLToPath(new URL(name, import.meta.url));
		files.set(name, await readBoundedRegular(path, 65536));
	}
	const sums = [...files].map(
		([name, bytes]) => createHash('sha256').update(bytes).digest('hex') + '  ' + name + '\n',
	);
	files.set('SHA256SUMS', Buffer.from(sums.join('')));
	return Buffer.from(storedZip(files));
}

if (import.meta.main) {
	const archive = await pack();
	await writeFile(new URL('../../../public/' + download, import.meta.url), archive);
	console.log(createHash('sha256').update(archive).digest('hex'), download);
}
