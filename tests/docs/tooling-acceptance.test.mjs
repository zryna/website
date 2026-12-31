import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('the historical M6 record stays tied to its reviewed source and exclusions', async () => {
	const root = new URL('../../src/content/docs/reference/', import.meta.url);
	const receipts = await readFile(new URL('documentation-bundles.md', root), 'utf8');
	const status = await readFile(new URL('compiler-status.md', root), 'utf8');
	const section = receipts.split('### Historical M6 import\n')[1]?.split('\n##')[0];
	assert(section, 'historical M6 section');
	const revision = '71fd69d99a39c22bdf262d1655a032aa76221f3e';
	const repo = 'https://github.com/zryna/zryna';
	assert.doesNotMatch(section, /under verification until/);
	for (const marker of [
		revision,
		'351da60bd4037e0f96c286045c8943f41fa99b03',
		`](${repo}/issues/410)`,
		`](${repo}/releases/tag/v0.1.0-playground-compiler.3)`,
		`](${repo}/releases/download/m6-source-evidence-${revision}-1/m6-source-evidence.json)`,
		'5fb4686d2a681bb43096197a682ace01e4ae436d22d0d5c94c203941a8356972',
		'does not approve later revisions',
		'standalone toolkit',
		'portable installer',
	]) {
		assert(section.includes(marker), marker);
	}
	assert(status.includes('](/reference/documentation-bundles/#historical-m6-import)'));
});
