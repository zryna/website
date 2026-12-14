import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';

// One small, reproducible ZIP32 download. Stored entries keep the bytes identical across hosts.
// Only the reviewed, flat file names from pack.mjs may be placed under this directory.
export function archive(files, folder = 'Zryna-Math') {
	assert(
		['Zryna-Math', 'Zryna-Readings', 'Zryna-Compute', 'Zryna-Tools', 'Zryna-Systems'].includes(
			folder,
		),
	);
	assert(files.size > 0 && files.size <= 24);
	const body = [],
		index = [];
	let offset = 0;
	for (const name of [...files.keys()].sort()) {
		assert.match(name, /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/);
		const path = Buffer.from(folder + '/' + name, 'ascii');
		const bytes = files.get(name);
		assert(Buffer.isBuffer(bytes) && bytes.length > 0 && bytes.length <= 64 * 1024);

		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(0x21, 12); // ZIP epoch, 1980-01-01.
		local.writeUInt32LE(crc32(bytes), 14);
		local.writeUInt32LE(bytes.length, 18);
		local.writeUInt32LE(bytes.length, 22);
		local.writeUInt16LE(path.length, 26);
		body.push(local, path, bytes);

		const entry = Buffer.alloc(46);
		entry.writeUInt32LE(0x02014b50, 0);
		entry.writeUInt16LE(20, 4);
		local.copy(entry, 6, 4);
		entry.writeUInt32LE(offset, 42);
		index.push(entry, path);
		offset += local.length + path.length + bytes.length;
	}
	const directory = Buffer.concat(index);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(files.size, 8);
	end.writeUInt16LE(files.size, 10);
	end.writeUInt32LE(directory.length, 12);
	end.writeUInt32LE(offset, 16);
	const zip = Buffer.concat([...body, directory, end]);
	assert(zip.length <= 128 * 1024);
	return zip;
}
