import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { unpack } from './zip-entries.mjs';
import { download, pack } from '../../tools/docs/pilot/pack.mjs';
import { readFile } from 'node:fs/promises';
import {
	archive,
	digest,
	exercises,
	hashFile,
	readManifest,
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
const sourceCommit = 'c'.repeat(40);
const sourceTree = 'd'.repeat(40);
const compilerSource = 'e'.repeat(40);
const linuxTarget = 'x86_64-unknown-linux-gnu';
const windowsTarget = 'x86_64-pc-windows-msvc';
function handoff(target) {
	const source = { target, sourceCommit, sourceTree };
	const setup = {
		format: 'zryna.portable-setup.v1',
		candidate: '0.1.0-candidate.3',
		status: 'review-candidate',
		productionAdmission: 'forbidden',
		...source,
		compilerSource,
	};
	return { ...source, manifest: { digest: ok[1][0], setup } };
}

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
		['setup.json', 256 * 1024 + 1],
		[archive('windows'), 192 * 1024 ** 2 + 1],
	]) {
		await assert.rejects(hashFile({ name, size }, name), /file/);
	}
	await assert.rejects(
		hashFile({ name: 'setup.json', size: 1, arrayBuffer: () => new ArrayBuffer(3) }, 'setup.json'),
		/length/,
	);
});
test('Only the exact reviewed manifest bytes supply the setup revision', async () => {
	const input = handoff(linuxTarget);
	const setup = input.manifest.setup;
	const text = JSON.stringify(setup, null, 2) + '\n';
	const file = new File([text], 'setup.json');
	const digest = await hashFile(file, 'setup.json');
	assert.deepEqual(await readManifest(file, digest.toUpperCase()), { digest, setup });
	assert.deepEqual(await readManifest(file, sha), { digest });
	for (const invalid of [
		'{',
		'null',
		'[]',
		new Uint8Array([0xff]),
		text.replace('{', '{\n  "sourceTree": "another",'),
	]) {
		const bad = new File([invalid], 'setup.json');
		const value = await hashFile(bad, 'setup.json');
		const manifest = await readManifest(bad, value);
		assert.deepEqual(manifest, { digest: value });
		const draft = report('linux', [ok[0], [value, value]], entries(), { ...input, manifest });
		assert(draft.includes('Handoff check | blocked · setup.json'));
		assert.doesNotMatch(draft, /another/);
	}
});
test('Missing, partial and wrong handoff data cannot admit candidate observations', () => {
	assert.equal(digest(' ' + sha.toUpperCase() + ' '), sha);
	assert.equal(match(sha, sha.toUpperCase()), 'match');
	assert.equal(match(sha, '7'.repeat(64)), 'mismatch');
	for (const value of ['', '0', sha + '0', sha.slice(1), sha.slice(1) + '?', null])
		assert.equal(match(value, value), 'missing');
	for (const checks of [[], [ok[0]], [['', sha], ok[1]], [ok[0], [sha, '2'.repeat(64)]]]) {
		const rows = results('linux', checks, entries());
		assert.equal(rows.filter((r) => r.status === 'blocked').length, 9);
		assert.deepEqual(
			rows.filter((r) => r.status === 'pass').map((r) => r.lane),
			[...Array(4).fill('checkout'), 'linux'],
		);
		assert(
			rows.filter((r) => r.lane === 'setup' || r.lane === 'extra').every((r) => r.actual === ''),
		);
	}
});
test('Matching file hashes alone cannot admit another build or host', () => {
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		const block = (identity, field) => {
			const lines = results(host, ok, entries(), identity);
			assert(
				lines
					.filter((r) => r.lane === 'setup' || r.lane === 'extra')
					.every((r) => r.status === 'blocked' && r.actual === ''),
			);
			assert(lines.filter((r) => r.lane === 'checkout').every((r) => r.status === 'pass'));
			const native = lines.filter((r) => r.lane === 'linux');
			assert.equal(native.length, host === 'linux' ? 1 : 0);
			assert(native.every((r) => !r.locked && r.status === 'pass'));
			const draft = report(host, ok, entries(), identity);
			assert(draft.includes('Handoff check | blocked · ' + field));
			assert.doesNotMatch(draft, /private input/);
		};
		block(undefined, 'target');
		block(handoff(target === linuxTarget ? windowsTarget : linuxTarget), 'target');
		for (const field of ['target', 'sourceCommit', 'sourceTree']) {
			const identity = handoff(target);
			identity[field] = 'private input';
			block(identity, field);
		}
		for (const field of [
			'format',
			'candidate',
			'status',
			'productionAdmission',
			'target',
			'sourceCommit',
			'sourceTree',
			'compilerSource',
		]) {
			const identity = handoff(target);
			delete identity.manifest.setup[field];
			block(identity, field);
			identity.manifest.setup[field] = 'private input';
			block(identity, field);
		}
		const rebuilt = handoff(target);
		rebuilt.manifest.setup.sourceCommit = compilerSource;
		rebuilt.manifest.setup.sourceTree = sourceCommit;
		block(rebuilt, 'sourceCommit');
		rebuilt.manifest.setup.sourceCommit = sourceCommit;
		block(rebuilt, 'sourceTree');
		rebuilt.manifest.digest = sha;
		block(rebuilt, 'setup.json SHA-256');
	}
});
test('The private report separates setup, compiler and comparison revisions', () => {
	const input = handoff(linuxTarget);
	const draft = report('linux', ok, entries(), input);
	assert(draft.includes('Setup target | ' + linuxTarget));
	assert(
		draft.includes('Outer setup sourceCommit / sourceTree | ' + sourceCommit + ' / ' + sourceTree),
	);
	assert(draft.includes('Bundled compilerSource | ' + compilerSource));
	assert(draft.includes('Checkout revision for comparison only | '));
	assert(draft.includes('Handoff check | match'));
	for (const [checks, field] of [
		[[[sha, ''], ok[1]], 'archive SHA-256'],
		[[[sha, ok[1][0]], ok[1]], 'archive SHA-256'],
		[[ok[0], [sha, ok[1][0]]], 'setup.json SHA-256'],
	]) {
		assert(
			report('linux', checks, entries(), input).includes('Handoff check | blocked · ' + field),
		);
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
	const linux = results('linux', ok, entries(), handoff(linuxTarget));
	const win = results('windows', ok, entries(), handoff(windowsTarget));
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
	const output = report('windows', ok, items, handoff(windowsTarget));
	assert.match(output, /i32 42 \| fail \| i32 41/);
	assert.match(output, /i32 9 \| incomplete/);
	assert.match(output, /i32 26 \| not run/);
	assert.match(output, /Separate M3 check|Separate M3 editor checks/);
	assert.match(output, /\| blocked \|/);
	assert.doesNotMatch(output, /private input|Optional Linux/);
	assert.doesNotMatch(report('linux', [[sha, 'private input'], ok[1]], items), /private input/);
});
test('The pilot download matches the two guides and blank reports byte for byte', async () => {
	const bytes = await readFile('public/' + download);
	assert.deepEqual(bytes, await pack());
	const files = unpack(bytes);
	const names = ['README.md', 'README-hi.md', 'linux-receipt.md', 'windows-receipt.md'];
	assert.deepEqual([...files.keys()].sort(), [...names, 'SHA256SUMS'].sort());
	const checksums = [];
	for (const name of names) {
		const contents = files.get(name);
		assert.deepEqual(contents, await readFile('tools/docs/pilot/' + name));
		checksums.push(createHash('sha256').update(contents).digest('hex') + '  ' + name + '\n');
	}
	assert.equal(files.get('SHA256SUMS').toString(), checksums.join(''));
	assert.match(files.get('linux-receipt.md').toString(), /x86_64-unknown-linux-gnu/);
	assert.match(files.get('windows-receipt.md').toString(), /x86_64-pc-windows-msvc/);
});

test('The pilot gives volunteers the public sign-up link before asking for a setup', async () => {
	const page = await readFile('src/content/docs/guides/pilot.mdx', 'utf8');
	const intro = page.split('<section class="pilot"')[0];
	const signup = 'https://github.com/zryna/zryna/issues/424#issuecomment-8114147304';
	assert.equal(intro.split(signup).length - 1, 2);
	const discussion = 'https://github.com/zryna/zryna/discussions/639';
	const [english, hindi] = intro.split('<div lang="hi">');
	for (const section of [english, hindi]) {
		assert.equal(section.split(signup).length - 1, 1);
		assert.equal(section.split(discussion).length - 1, 1);
		for (const detail of ['Ubuntu 24.04 x64', 'Windows Server 2022 x64', 'setup.json', 'not run']) {
			assert.ok(section.replace(/\s+/gu, ' ').includes(detail), detail);
		}
	}
	assert.match(intro, /Linux x86-64/);
	assert.match(intro, /Windows x86-64/);
	assert.match(intro, /wait for a reviewed handoff/i);
	assert.match(intro, /इंस्टॉल न करें/);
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
	for (const key of ['target', 'sourceCommit', 'sourceTree', 'compilerSource']) {
		const [en, hi] = page.split('<h2 id="steps-hi"');
		assert(en.includes(key) && hi.includes(key));
	}
	assert.doesNotMatch(
		ui + logic,
		/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|innerHTML|WebSocket|FormData)\b/,
	);
	const route = '/guides/pilot/';
	const html =
		`<a href="/${download}" download>Download the pilot kit</a>` +
		'<p>Setup pilot worksheet 0.1.0-candidate.3 Stop on a mismatch Save a private draft हिंदी में जाँच कैसे करें</p>' +
		'<p>Never attach it to a public reply. रिपोर्ट सार्वजनिक जवाब में न लगाएँ।</p><div id="pilot-load">The worksheet needs JavaScript</div>';
	verifyContent(route, html);
	for (const part of [
		download,
		'pilot-load',
		'Stop on a mismatch',
		'0.1.0-candidate.3',
		'worksheet needs JavaScript',
		'Never attach it to a public reply.',
		'रिपोर्ट सार्वजनिक जवाब में न लगाएँ।',
	]) {
		assert.throws(() => verifyContent(route, html.replace(part, '')));
	}
});

test('Both worksheet languages explain how to record a failed project creation', async () => {
	const page = await readFile('src/content/docs/guides/pilot.mdx', 'utf8');
	const [english, hindi] = page.split('<h2 id="steps-hi"');
	for (const [text, diagnostics] of [
		[english, 'diagnostic code, exit status and issue number'],
		[hindi, 'डायग्नोस्टिक कोड, एग्ज़िट स्टेटस और इश्यू नंबर'],
	]) {
		const paragraph = text.split(/\n\n/u).find((part) => part.includes('`zryna new`'));
		assert.ok(paragraph, 'project creation guidance');
		const instructions = paragraph.replace(/\s+/gu, ' ');
		assert.match(instructions, /after a verified installation|इंस्टॉल की पुष्टि के बाद/u);
		assert.match(instructions, /offline receipt|ऑफ़लाइन रिपोर्ट/u);
		assert.match(instructions, /\*\*Scaffold hello\*\*/u);
		assert.ok(instructions.includes(diagnostics));
		assert.match(instructions, /\*\*Follow-up\*\*/u);
		assert.match(instructions, /JavaScript and WebAssembly|JavaScript और WebAssembly/u);
		assert.match(instructions, /`blocked`/u);
		assert.match(instructions, /actual results blank|वास्तविक नतीजे के खाने खाली/u);
	}
});

test('Both worksheet languages explain what to fill in after downloading the draft', async () => {
	const page = await readFile('src/content/docs/guides/pilot.mdx', 'utf8');
	const [english, hindi] = page.replace(/\s+/gu, ' ').split('<h2 id="steps-hi"');
	assert.match(hindi, /डाउनलोड की गई Markdown रिपोर्ट.*संस्करण और एग्ज़िट कोड/u);
	assert.match(hindi, /लगा समय.*मापने का तरीका/u);
	assert.match(english, /downloaded Markdown draft.*versions and exit codes/u);
	assert.match(english, /elapsed time.*measurement method/u);
});

test('The worksheet, offline guides and private drafts use the corrected editor exercise', async () => {
	const root = 'https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/';
	const exercise = root + 'docs/PORTABLE_SETUP.md#editor-exercise';
	const commands = root + 'docs/BETA_PILOT_KIT.md#fixed-candidate-exercise';
	const page = await readFile('src/content/docs/guides/pilot.mdx', 'utf8');
	const [english, hindi] = page.split('<h2 id="steps-hi"');
	const files = unpack(await readFile('public/' + download));
	for (const [text, twice, save, quoteHint] of [
		[english, 'twice', 'then save', 'Keep the quotes'],
		[hindi, 'दो बार', 'फ़ाइल सहेजें', 'उद्धरण चिह्न रहने दें'],
		[files.get('README.md').toString(), 'twice', 'then save', 'Keep the quotes'],
		[files.get('README-hi.md').toString(), 'दो बार', 'फ़ाइल सहेजें', 'उद्धरण चिह्न रहने दें'],
	]) {
		assert.ok(text.includes(exercise), 'link to the reviewed exercise');
		assert.ok(text.includes(commands), 'link to the fixed command examples');
		const shell = text.slice(text.indexOf(commands), text.indexOf(exercise)).replace(/\s+/gu, ' ');
		assert.ok(shell.includes('Linux') && shell.includes('Windows PowerShell'));
		assert.ok(shell.includes('setup.json'));
		assert.ok(shell.includes(quoteHint));
		const instructions = text.replace(/\s+/gu, ' ');
		assert.match(instructions, /`x \+ y`.*`x \+ missing`/u);
		const file = instructions.indexOf('`control-flow.zry`');
		assert.ok(file >= 0);
		const control = instructions.slice(file);
		const beforeRun = control.split('Run Saved File');
		assert.ok(beforeRun.length > 1);
		assert.ok(beforeRun[0].includes(twice));
		assert.ok(beforeRun[0].indexOf(save) > beforeRun[0].indexOf(twice), 'save M2 before Run');
	}
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		const draft = report(host, ok, entries(), handoff(target));
		assert.ok(draft.includes(commands));
		assert.ok(draft.includes(exercise));
	}
});

test('Both languages give the separate Run profile for all four packaged examples', async () => {
	const page = await readFile('src/content/docs/guides/pilot.mdx', 'utf8');
	const [english, hindi] = page.split('<h2 id="steps-hi"');
	const files = unpack(await readFile('public/' + download));
	for (const [label, text, everyRun] of [
		['English worksheet', english, 'each time you run a saved file'],
		['Hindi worksheet', hindi, 'हर बार'],
		['English offline guide', files.get('README.md').toString(), 'each time you run a saved file'],
		['Hindi offline guide', files.get('README-hi.md').toString(), 'हर बार'],
	]) {
		const instructions = text.replace(/\s+/gu, ' ');
		assert.ok(
			instructions.includes('**Zryna: Select Run profile**'),
			label + ' names the Run picker',
		);
		assert.ok(instructions.includes(everyRun), label + ' repeats the profile choice on every run');
		assert.match(
			instructions,
			/\*\*Zryna: Select Editor Profile\*\*.*\*\*M2 control flow\*\*/u,
			label,
		);
		const rows = text
			.split('\n')
			.filter((line) => /^\| `(?:main|control-flow)\.zry`/u.test(line))
			.map((line) =>
				line
					.split('|')
					.slice(1, -1)
					.map((cell) => cell.trim().replaceAll('`', '')),
			);
		assert.deepEqual(
			rows,
			[
				['main.zry', 'i32-v1', 'add', 'javascript', '13, -4', 'i32 9'],
				['main.zry', 'i32-v1', 'double', 'webassembly', '13', 'i32 26'],
				['control-flow.zry', 'control-flow-v1', 'accumulate', 'javascript', 'true, 5', 'i32 10'],
				['control-flow.zry', 'control-flow-v1', 'accumulate', 'webassembly', 'false, 3', 'i32 -6'],
			],
			label + ' has complete picker choices, inputs and expected results',
		);
	}
	assert.match(english, /id="pilot-run-profiles"/u);
	assert.match(hindi, /id="pilot-run-profiles-hi"/u);
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		const draft = report(host, ok, entries(), handoff(target));
		assert.match(draft, /https:\/\/zryna\.com\/guides\/pilot\/#pilot-run-profiles/u);
	}
});

test('Only a verified handoff and successful installation unlock setup results', () => {
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		const source = handoff(target);
		const items = entries();
		for (const status of ['not run', 'blocked', 'fail']) {
			items[0].status = status;
			const rows = results(host, ok, items, source);
			assert.equal(rows[0].status, status);
			assert.equal(rows[0].locked, false);
			for (const row of rows.slice(1)) {
				if (row.lane === 'checkout' || row.lane === 'linux') {
					assert.equal(row.locked, false);
					assert.equal(row.status, 'pass');
				} else {
					assert.equal(row.locked, true);
					assert.equal(row.status, 'blocked');
					assert.equal(row.actual, '');
				}
			}
			const draft = report(host, ok, items, source).split('## Source checkout only')[0];
			assert.doesNotMatch(draft, /\| (pass|fail) \| i32/);
		}
		items[0].status = 'observed';
		const ready = results(host, ok, items, source);
		assert(ready.every((row) => !row.locked && row.status === 'pass'));
	}
});

test('An interrupted handoff keeps untouched exercises unrun in both private reports', () => {
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		const untouched = exercises.map(() => ({ status: 'not run', value: '' }));
		const source = handoff(target);
		for (const checks of [[], [ok[0], [sha, '7'.repeat(64)]]]) {
			const rows = results(host, checks, untouched, source);
			assert.equal(rows[0].status, 'blocked');
			assert(rows[0].locked);
			assert(rows.slice(1).every((r) => r.status === 'not run' && !r.actual));
			const draft = report(host, checks, untouched, source);
			assert.equal(draft.match(/\| blocked \|/g)?.length, 1);
			assert.equal(draft.match(/\| not run \|/g)?.length, rows.length - 1);
		}
		const rows = results(host, ok, untouched, source);
		assert(rows.every((row) => row.status === 'not run'));
	}
});

test('The offline guides, blank forms and saved drafts route reports to the reviewer privately', async () => {
	const files = unpack(await readFile('public/' + download));
	const en = files.get('README.md').toString();
	const hi = files.get('README-hi.md').toString();
	assert.match(en, /Before installing, ask your reviewer how to return the report privately/);
	assert.match(hi, /इंस्टॉल करने से पहले समीक्षक से रिपोर्ट भेजने का निजी तरीका पूछें/);
	assert.match(en, /Never attach it to a public reply/);
	assert.match(hi, /रिपोर्ट सार्वजनिक जवाब में न लगाएँ/);
	assert.doesNotMatch(en, /post a short sanitized summary/);
	assert.doesNotMatch(hi, /सामान्य प्रतिक्रिया के लिए/);
	for (const [host, target] of [
		['linux', linuxTarget],
		['windows', windowsTarget],
	]) {
		for (const text of [
			files.get(host + '-receipt.md').toString(),
			report(host, ok, entries(), handoff(target)),
		]) {
			assert.match(text, /Share this report privately with your reviewer/);
			assert.match(text, /Never attach it to a public reply/);
		}
	}
});
