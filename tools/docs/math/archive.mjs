import assert from 'node:assert/strict';
import { storedZip } from '../../../public/labs/projects/zip.js';

// These older lessons each have one directory with a flat, reviewed file list.
export function archive(files, folder = 'Zryna-Math') {
	assert(
		[
			'Zryna-Math',
			'Zryna-Readings',
			'Zryna-Compute',
			'Zryna-Tools',
			'Zryna-Systems',
			'Zryna-Balance',
		].includes(folder),
	);
	assert(files.size > 0 && files.size <= 24);
	const entries = new Map();
	for (const [name, bytes] of files) {
		assert.match(name, /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/);
		assert(Buffer.isBuffer(bytes));
		entries.set(folder + '/' + name, bytes);
	}
	return Buffer.from(storedZip(entries));
}
