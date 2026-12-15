import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
	archive,
	digest,
	exercises,
	hashFile,
	match,
	outcome,
	report,
	results,
} from '../../public/labs/pilot/record.js';
import { verifyContent } from '../../tools/docs/check-published-content.mjs';

const sha = 'a'.repeat(64);
const ok = [
	[sha, sha],
	['b'.repeat(64), 'B'.repeat(64)],
];
const entries = () => exercises.map(([, , , n]) => ({ status: 'observed', value: String(n) }));

test('Only the exact candidate filenames and bounded bytes are hashed', async () => {
	assert.equal(archive('linux'), 'zryna-setup-0.1.0-candidate.3-x86_64-unknown-linux-gnu.tar.gz');
	assert.equal(archive('windows'), 'zryna-setup-0.1.0-candidate.3-x86_64-pc-windows-msvc.zip');
	assert.throws(() => archive('mac'));
	assert.throws(() => archive('toString'));
	assert.throws(() => archive(['linux']));
	const manifest = new File(['abc'], 'setup.json');
	assert.equal(
		await hashFile(manifest, 'setup.json'),
		'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
	);
	await assert.rejects(hashFile(manifest, archive('windows')), /file/);
	await assert.rejects(hashFile(new File([], 'setup.json'), 'setup.json'), /file/);
	for (const [name, size] of [
		['setup.json', 1024 ** 2 + 1],
		[archive('windows'), 192 * 1024 ** 2 + 1],
	]) {
		await assert.rejects(hashFile({ name, size }, name), /file/);
	}
	await assert.rejects(
		hashFile({ name: 'setup.json', size: 1, arrayBuffer: () => new ArrayBuffer(3) }, 'setup.json'),
		/length/,
	);
});
test('Missing, partial and wrong handoff data cannot admit candidate observations', () => {
	assert.equal(digest(' ' + sha.toUpperCase() + ' '), sha);
	assert.equal(match(sha, sha.toUpperCase()), 'match');
	assert.equal(match(sha, '7'.repeat(64)), 'mismatch');
	for (const value of ['', '0', sha + '0', sha.slice(1), sha.slice(1) + '?', null])
		assert.equal(match(value, value), 'missing');
	for (const checks of [[], [ok[0]], [['', sha], ok[1]], [ok[0], [sha, '2'.repeat(64)]]]) {
		const rows = results('linux', checks, entries());
		assert.equal(rows.filter((r) => r.status === 'blocked').length, 10);
		assert.deepEqual(
			rows.filter((r) => r.status === 'pass').map((r) => r.lane),
			Array(4).fill('checkout'),
		);
		assert(rows.filter((r) => r.lane !== 'checkout').every((r) => r.actual === ''));
	}
});
test('A valid scalar must equal the expected signed i32', () => {
	const actual = (value) => outcome(-6, { status: 'observed', value });
	assert.equal(actual('-6'), 'pass');
	for (const n of ['0', '-2147483648', '2147483647', '6']) assert.equal(actual(n), 'fail');
	for (const n of ['', '-', '-6.0', '6e0', '-06', '2147483648', '-2147483649', '0x6', ' | bogus'])
		assert.equal(actual(n), 'incomplete');
	for (const status of ['blocked', 'fail', 'not run'])
		assert.equal(outcome(-6, { value: '-6', status }), status);
	assert.throws(() => outcome(-6, { status: 'pass' }));
});
test('Eight candidate rows stay separate from editor M3, checkout and optional Linux', () => {
	const linux = results('linux', ok, entries());
	const win = results('windows', ok, entries());
	assert.equal(linux.length, 14);
	assert.deepEqual(win, linux.slice(0, -1));
	assert.deepEqual(
		linux.filter((r) => r.lane === 'setup').map((r) => r.actual),
		['', 'i32 42', 'i32 42', 'i32 9', 'i32 26', 'i32 10', 'i32 -6', ''],
	);
	assert.deepEqual(
		win.filter((r) => r.lane === 'checkout').map((r) => r.actual),
		['i32 42', 'i32 42', 'i32 65', 'i32 65'],
	);
	assert.equal(linux.at(-1).lane, 'linux');
	assert.equal(win[8].lane, 'extra');
	assert(linux.every((r) => r.status === 'pass'));
});
test('Private drafts retain missing results and wrong numbers without copying free text', () => {
	const items = entries();
	items[1].value = '41';
	items[3].value = 'private input';
	items[4].status = 'not run';
	items[8].status = 'blocked';
	const output = report('windows', ok, items);
	assert.match(output, /i32 42 \| fail \| i32 41/);
	assert.match(output, /i32 9 \| incomplete/);
	assert.match(output, /i32 26 \| not run/);
	assert.match(output, /Separate M3 check|Separate M3 editor checks/);
	assert.match(output, /\| blocked \|/);
	assert.doesNotMatch(output, /private input|Optional Linux/);
	assert.doesNotMatch(report('linux', [[sha, 'private input'], ok[1]], items), /private input/);
});
test('The public worksheet keeps the fallback, pinned guidance and local-only controls', async () => {
	const [page, ui, logic] = await Promise.all(
		[
			'src/content/docs/guides/pilot.mdx',
			'public/labs/pilot/worksheet.js',
			'public/labs/pilot/record.js',
		].map((f) => readFile(f, 'utf8')),
	);
	assert.match(page, /docs\/BETA_PILOT_REPORT.md/);
	assert.match(page, /docs\/PORTABLE_SETUP.md/);
	assert.match(page, /SECURITY.md/);
	assert.doesNotMatch(
		ui + logic,
		/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|innerHTML|WebSocket|FormData)\b/,
	);
	const route = '/guides/pilot/';
	const html =
		'<p>Setup pilot worksheet 0.1.0-candidate.3 Stop on a mismatch Save a private draft हिंदी में जाँच कैसे करें</p><div id="pilot-load">The worksheet needs JavaScript</div>';
	verifyContent(route, html);
	for (const part of [
		'pilot-load',
		'Stop on a mismatch',
		'0.1.0-candidate.3',
		'worksheet needs JavaScript',
	]) {
		assert.throws(() => verifyContent(route, html.replace(part, '')));
	}
});
