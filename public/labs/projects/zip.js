// Stored ZIP32 entries with a fixed epoch, shared by the local editor and the lesson builder.
// Callers select all paths. Student text only supplies the contents of src/main.zry.
function crc(bytes) {
	let sum = 0xffffffff;
	for (const byte of bytes) {
		sum ^= byte;
		for (let i = 0; i < 8; i++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
	}
	return (sum ^ 0xffffffff) >>> 0;
}

function zipName(name) {
	if (typeof name !== 'string' || name.length > 128) throw new Error('Unexpected file name');
	const parts = name.split('/');
	if (
		parts.length > 4 ||
		parts.some(
			(part) =>
				!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(part) ||
				part.endsWith('.') ||
				/^(?:con|prn|aux|nul|lpt[1-9]|com[1-9])(?:\.|$)/i.test(part),
		)
	)
		throw new Error('Unexpected file path');
	return new TextEncoder().encode(name);
}

export function storedZip(files) {
	if (!(files instanceof Map) || files.size < 1 || files.size > 32)
		throw new Error('Unexpected file count');
	const names = new Set();
	const body = [],
		directory = [];
	let offset = 0,
		indexSize = 0;
	for (const name of [...files.keys()].sort()) {
		const path = zipName(name);
		const key = name.toLowerCase();
		for (const other of names) {
			if (key === other || key.startsWith(other + '/') || other.startsWith(key + '/')) {
				throw new Error('Overlapping paths');
			}
		}
		names.add(key);
		const bytes = files.get(name);
		if (!(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > 65536) {
			throw new Error('Unexpected file size');
		}

		const local = new Uint8Array(30);
		const header = new DataView(local.buffer);
		header.setUint32(0, 0x04034b50, true);
		header.setUint16(4, 20, true);
		header.setUint16(12, 0x21, true); // 1980-01-01
		header.setUint32(14, crc(bytes), true);
		header.setUint32(18, bytes.length, true);
		header.setUint32(22, bytes.length, true);
		header.setUint16(26, path.length, true);
		body.push(local, path, bytes);

		const entry = new Uint8Array(46);
		const meta = new DataView(entry.buffer);
		meta.setUint32(0, 0x02014b50, true);
		meta.setUint16(4, 20, true);
		entry.set(local.subarray(4), 6);
		meta.setUint32(42, offset, true);
		directory.push(entry, path);
		indexSize += entry.length + path.length;
		offset += local.length + path.length + bytes.length;
		if (offset + indexSize + 22 > 128 * 1024) throw new Error('Download too large');
	}

	const end = new Uint8Array(22);
	const tail = new DataView(end.buffer);
	tail.setUint32(0, 0x06054b50, true);
	tail.setUint16(8, files.size, true);
	tail.setUint16(10, files.size, true);
	tail.setUint32(12, indexSize, true);
	tail.setUint32(16, offset, true);
	const result = new Uint8Array(offset + indexSize + end.length);
	let position = 0;
	for (const block of [...body, ...directory, end]) {
		result.set(block, position);
		position += block.length;
	}
	return result;
}
