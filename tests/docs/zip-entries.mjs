import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';

// Decode the stored entries independently and check the offsets and both CRC fields.
export function unpack(raw) {
	const data = Buffer.from(raw);
	const result = new Map();
	const end = data.length - 22;
	assert.equal(data.readUInt32LE(end), 0x06054b50);
	const count = data.readUInt16LE(end + 10);
	const start = data.readUInt32LE(end + 16);
	assert.equal(start + data.readUInt32LE(end + 12), end);
	assert.equal(data.readUInt16LE(end + 20), 0);
	let pos = 0,
		index = start;
	for (let i = 0; i < count; i++) {
		assert.equal(data.readUInt32LE(pos), 0x04034b50);
		assert.equal(data.readUInt16LE(pos + 8), 0);
		assert.equal(data.readUInt32LE(index), 0x02014b50);
		assert.equal(data.readUInt32LE(index + 42), pos);
		assert.deepEqual(data.subarray(index + 6, index + 32), data.subarray(pos + 4, pos + 30));
		const size = data.readUInt32LE(pos + 18);
		assert.equal(size, data.readUInt32LE(pos + 22));
		const length = data.readUInt16LE(pos + 26);
		const name = data.toString('ascii', pos + 30, pos + 30 + length);
		assert.equal(name, data.toString('ascii', index + 46, index + 46 + length));
		const payload = data.subarray(pos + 30 + length, pos + 30 + length + size);
		assert.equal(crc32(payload), data.readUInt32LE(pos + 14));
		assert(!result.has(name));
		result.set(name, payload);
		pos += 30 + length + size;
		index += 46 + length;
	}
	assert.equal(pos, start);
	assert.equal(index, end);
	return result;
}
