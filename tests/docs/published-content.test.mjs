import assert from 'node:assert/strict';
import test from 'node:test';
import {
	CONTENT,
	M4_CONTENT,
	TUTORIAL_CONTENT,
	verifyContent,
	verifyHeaders,
	verifyHttpsRedirect,
} from '../../tools/docs/check-published-content.mjs';

test('rendered M4 walkthroughs reject missing commands, results and capability boundaries', () => {
	const commit = 'a'.repeat(40);
	for (const [route, markers] of M4_CONTENT) {
		const html = `<main>${commit} ${markers.join(' ')}</main>`;
		verifyContent(route, html, commit, 'b'.repeat(64));
		assert.throws(() =>
			verifyContent(route, html.replace(commit, 'c'.repeat(40)), commit, 'b'.repeat(64)),
		);
		for (const marker of markers)
			assert.throws(() =>
				verifyContent(route, html.replaceAll(marker, ''), commit, 'b'.repeat(64)),
			);
	}
});

test('the M4 conformance page ties all twelve rows to their hosts and revision', () => {
	const route = '/reference/compiler/next/reference/m4-conformance/';
	const commit = 'a'.repeat(40);
	const check = (html) => verifyContent(route, html, commit, 'b'.repeat(64));
	const html = `<main>${commit}
		The registry has 12 rows covering six modes on Linux x86-64 and Windows x64.
		Exact-limit tests, live publication and the static not-evaluated status.
		Each new revision needs fresh review and live verification.</main>`;
	check(html);
	for (const [before, after] of [
		['12 rows covering six modes', 'twelve primary rows'],
		['Windows x64', 'Windows ARM64'],
		['Each new revision needs fresh review and live verification.', ''],
	]) {
		assert.throws(() => check(html.replace(before, after)), /required M4 content missing/);
	}
});

test('rendered public content rejects stale provenance and missing M3 or M6 contracts', () => {
	const commit = 'a'.repeat(40);
	const digest = 'b'.repeat(64);
	for (const [route, markers] of CONTENT) {
		const html = `<main>${commit} ${digest} ${markers.join(' ').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</main>`;
		verifyContent(route, html, commit, digest);
		assert.throws(() => verifyContent(route, html.replace(commit, 'c'.repeat(40)), commit, digest));
		for (const marker of markers) {
			const stripped = html.replaceAll(marker.replaceAll('<', '&lt;').replaceAll('>', '&gt;'), '');
			assert.throws(() => verifyContent(route, stripped, commit, digest));
		}
	}
});

test('rendered tutorial content retains the immutable release identity and lesson markers', () => {
	const commit = 'a'.repeat(40);
	const digest = 'b'.repeat(64);
	const releaseCommit = '841c8aee901782c9f7bf442bfe8eb2fe6b7f6446';
	for (const [route, markers] of TUTORIAL_CONTENT) {
		const html = `<main>0.2.1 ${releaseCommit} ${markers.join(' ').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</main>`;
		verifyContent(route, html, commit, digest);
		assert.throws(() =>
			verifyContent(route, html.replace(releaseCommit, 'c'.repeat(40)), commit, digest),
		);
		for (const marker of markers) {
			const stripped = html.replaceAll(marker.replaceAll('<', '&lt;').replaceAll('>', '&gt;'), '');
			assert.throws(() => verifyContent(route, stripped, commit, digest));
		}
	}
});

test('HTTPS verification accepts permanent redirects and rejects unsafe or temporary redirects', () => {
	const origin = 'https://zryna.com';
	for (const status of [301, 308]) {
		verifyHttpsRedirect(status, `${origin}/`, origin);
		for (const location of [
			null,
			'',
			'/',
			'http://zryna.com/',
			'https://example.com/',
			`${origin}/other`,
			`${origin}/?next=other`,
		])
			assert.throws(() => verifyHttpsRedirect(status, location, origin));
	}
	for (const status of [200, 302, 303, 307, 404])
		assert.throws(() => verifyHttpsRedirect(status, `${origin}/`, origin));
});

test('runtime verification rejects missing or weakened security headers', () => {
	const entries = {
		'x-content-type-options': 'nosniff',
		'x-frame-options': 'DENY',
		'referrer-policy': 'strict-origin-when-cross-origin',
		'permissions-policy': 'camera=(), microphone=(), geolocation=()',
	};
	verifyHeaders(new Headers(entries));
	for (const key of Object.keys(entries)) {
		const changed = new Headers(entries);
		changed.delete(key);
		assert.throws(() => verifyHeaders(changed));
	}
});

test('semantic-version routes require their own immutable compiler identity', () => {
	const commit = 'd'.repeat(40);
	const html = `<main>${commit}</main>`;
	verifyContent(
		'/reference/compiler/0.1.0/reference/example/',
		html,
		commit,
		'e'.repeat(64),
		'/reference/compiler/0.1.0/',
	);
	assert.throws(() =>
		verifyContent(
			'/reference/compiler/0.1.0/reference/example/',
			html.replace(commit, 'f'.repeat(40)),
			commit,
			'e'.repeat(64),
			'/reference/compiler/0.1.0/',
		),
	);
});
