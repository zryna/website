import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import sharp from 'sharp';

// Exercise the site's optimizer with the scoped selector parser pins.
test('optimized SVG preserves class and attribute styles through rasterization', async () => {
	const fromSite = createRequire(import.meta.url);
	const fromFramework = createRequire(fromSite.resolve('astro'));
	const { optimize } = fromFramework('svgo');
	const input = [
		'<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1" viewBox="0 0 2 1">',
		'<style>.zone { fill: red } [data-marker="2"] { fill: blue }</style>',
		'<rect width="1" height="1" class="zone"/>',
		'<rect x="1" width="1" height="1" data-marker="2"/>',
		'</svg>',
	].join('');
	const output = optimize(input).data;
	assert.doesNotMatch(output, /<style\b/);
	const pixels = await sharp(Buffer.from(output)).ensureAlpha().raw().toBuffer();
	assert.deepEqual([...pixels], [255, 0, 0, 255, 0, 0, 255, 255]);
});
