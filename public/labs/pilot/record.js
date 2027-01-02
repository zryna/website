const targets = {
	linux: 'x86_64-unknown-linux-gnu',
	windows: 'x86_64-pc-windows-msvc',
};
export function target(host) {
	if (typeof host !== 'string' || !Object.hasOwn(targets, host))
		throw new Error('Select a supported host');
	return targets[host];
}

const candidate = '0.1.0-candidate.3';
export function archive(host) {
	return 'zryna-setup-' + candidate + '-' + target(host) + (host === 'linux' ? '.tar.gz' : '.zip');
}

export function digest(value) {
	return typeof value === 'string' && /^[a-fA-F0-9]{64}$/.test(value.trim())
		? value.trim().toLowerCase()
		: '';
}

async function readFile(file, name) {
	const max = name === 'setup.json' ? 256 * 1024 : 192 * 1024 ** 2;
	if (file.name !== name || file.size < 1 || file.size > max) throw new Error('file');
	const bytes = await file.arrayBuffer();
	if (bytes.byteLength !== file.size) throw new Error('length');
	const hash = await crypto.subtle.digest('SHA-256', bytes);
	return {
		bytes,
		digest: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(''),
	};
}

export async function hashFile(file, name) {
	return (await readFile(file, name)).digest;
}

export function match(expected, observed) {
	if (!digest(expected) || !digest(observed)) return 'missing';
	return digest(expected) === digest(observed) ? 'match' : 'mismatch';
}

export async function readManifest(file, supplied) {
	const { bytes, digest } = await readFile(file, 'setup.json');
	if (match(supplied, digest) !== 'match') return { digest };
	try {
		const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
		const setup = JSON.parse(text);
		// The fixed setup writer uses this exact layout. Reject ambiguous duplicate keys.
		if (
			setup &&
			typeof setup === 'object' &&
			!Array.isArray(setup) &&
			text === JSON.stringify(setup, null, 2) + '\n'
		)
			return { digest, setup };
	} catch {
		// Keep the digest for a blocked report without copying untrusted text.
	}
	return { digest };
}

const revision = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const identity = {
	format: 'zryna.portable-setup.v1',
	candidate,
	status: 'review-candidate',
	productionAdmission: 'forbidden',
};

export function reviewProblem(host, checks, source = {}) {
	if (source.target !== target(host)) return 'target';
	if (!revision(source.sourceCommit)) return 'sourceCommit';
	if (!revision(source.sourceTree)) return 'sourceTree';
	if (!digest(checks[0]?.[0])) return 'archive SHA-256';
	if (!digest(checks[1]?.[0])) return 'setup.json SHA-256';
	return '';
}

export function handoffProblem(host, checks, source = {}) {
	const missing = reviewProblem(host, checks, source);
	if (missing) return missing;
	if (match(...checks[0]) !== 'match') return 'archive SHA-256';
	if (
		checks.length !== 2 ||
		match(...checks[1]) !== 'match' ||
		source.manifest?.digest !== digest(checks[1][1])
	)
		return 'setup.json SHA-256';
	const setup = source.manifest.setup;
	if (!setup) return 'setup.json';
	for (const [field, value] of Object.entries(identity)) if (setup[field] !== value) return field;
	for (const field of ['target', 'sourceCommit', 'sourceTree'])
		if (setup[field] !== source[field]) return field;
	if (!revision(setup.compilerSource)) return 'compilerSource';
	return '';
}

// Keep each lane in the order of the compiler pilot report.
export const exercises = [
	['setup', 'Install · zryna 0.2.3', 'इंस्टॉल · zryna 0.2.3'],
	['setup', 'CLI · JavaScript · main()', null, 42],
	['setup', 'CLI · WebAssembly · main()', null, 42],
	['setup', 'Editor · JavaScript · add(13, −4)', null, 9],
	['setup', 'Editor · WebAssembly · double(13)', null, 26],
	['setup', 'Editor M2 · JavaScript · accumulate(true, 5)', null, 10],
	['setup', 'Editor M2 · WebAssembly · accumulate(false, 3)', null, -6],
	[
		'setup',
		'Editor · Scalar and M2 format, diagnostics and save',
		'एडिटर · Scalar और M2 फ़ॉर्मैट, त्रुटि संदेश और सेव',
	],
	[
		'extra',
		'Editor M3 · Format and diagnostics only',
		'एडिटर M3 · सिर्फ़ फ़ॉर्मैट और त्रुटि संदेश',
	],
	['checkout', 'M1 · JavaScript · add(20, 22)', null, 42],
	['checkout', 'M2 · WebAssembly · choose(true, 21)', null, 42],
	['checkout', 'M3 · JavaScript · score(2, 3)', null, 65],
	['checkout', 'M3 · WebAssembly · score(2, 3)', null, 65],
	['linux', 'Optional native run · same scalar result', 'वैकल्पिक नेटिव जाँच · समान परिणाम'],
];

export function requiresSetup(lane) {
	return lane === 'setup' || lane === 'extra';
}

export function outcome(expected, entry) {
	const { status, value } = entry;
	if (['blocked', 'fail', 'not run'].includes(status)) return status;
	if (status !== 'observed') throw new Error('Unknown status');
	if (expected === undefined) return 'pass';
	if (
		!/^-?(0|[1-9][0-9]{0,9})$/.test(value) ||
		typeof value !== 'string' ||
		Number(value) < -2147483648 ||
		Number(value) > 2147483647
	)
		return 'incomplete';
	return Number(value) === expected ? 'pass' : 'fail';
}

export function results(host, checks, entries, source) {
	const ready = !handoffProblem(host, checks, source);
	const installed = ready && entries[0].status === 'observed';
	return exercises.flatMap(([lane, name, , expected], index) => {
		if (lane === 'linux' && host !== 'linux') return [];
		const entry = entries[index];
		const state = outcome(expected, entry);
		const locked = requiresSetup(lane) && (index === 0 ? !ready : !installed);
		// A failed handoff blocks installation. Later untouched exercises were never run.
		const status = locked && (index === 0 || state !== 'not run') ? 'blocked' : state;
		const actual =
			entry.status === 'observed' && expected !== undefined && ['pass', 'fail'].includes(status)
				? 'i32 ' + Number(entry.value)
				: '';
		return [
			{
				lane,
				locked,
				name,
				expected: expected === undefined ? 'See exercise' : 'i32 ' + expected,
				actual,
				status,
			},
		];
	});
}

export function report(host, checks, entries, source = {}) {
	const rows = results(host, checks, entries, source);
	const field = handoffProblem(host, checks, source);
	const setup = source.manifest?.setup;
	const id = (value) => (revision(value) ? value : 'missing');
	const triple = (value) => (Object.values(targets).includes(value) ? value : 'missing');
	const output = [
		'# Private setup pilot draft',
		'',
		'[Fixed exercise](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/BETA_PILOT_KIT.md#fixed-candidate-exercise)',
		'[Editor exercise](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/PORTABLE_SETUP.md#editor-exercise)',
		'[Run profile choices](https://zryna.com/guides/pilot/#pilot-run-profiles)',
		'',
		'Omit names, secrets, source, logs and private paths.',
		'Share this report privately with your reviewer. Never attach it to a public reply.',
		'Enter missing details offline. Self-reported comparisons do not authorize publication.',
		'',
		'Field | Value',
		'--- | ---',
		'UTC draft date | ' + new Date().toISOString().slice(0, 10),
		'Host | ' + host + ' x86-64',
		'Candidate | ' + archive(host),
		'Handoff check | ' + (field ? 'blocked · ' + field : 'match'),
		'Reviewed target | ' + triple(source.target),
		'Reviewed sourceCommit / sourceTree | ' +
			id(source.sourceCommit) +
			' / ' +
			id(source.sourceTree),
		'Setup target | ' + triple(setup?.target),
		'Outer setup sourceCommit / sourceTree | ' +
			id(setup?.sourceCommit) +
			' / ' +
			id(setup?.sourceTree),
		'Bundled compilerSource | ' + id(setup?.compilerSource),
		'OS release and clean image or existing machine | ',
		'Reported compiler, server and extension versions | ',
		'Editor version and isolated profile used | ',
		'Checkout revision for comparison only | ',
		...(host === 'linux' ? ['GNU toolchain if used | '] : []),
		'',
		'| File | Supplied SHA-256 | Calculated SHA-256 | Comparison |',
		'| --- | --- | --- | --- |',
		...checks.map(
			([a, b], i) =>
				'| ' +
				(i ? 'setup.json' : 'Archive') +
				' | ' +
				(digest(a) || 'missing') +
				' | ' +
				(digest(b) || 'missing') +
				' | ' +
				match(a, b) +
				' |',
		),
	];
	for (const [lane, title] of [
		['setup', 'Candidate setup'],
		['extra', 'Separate M3 editor checks'],
		['checkout', 'Source checkout only'],
		['linux', 'Optional Linux exercise'],
	]) {
		const selected = rows.filter((r) => r.lane === lane);
		if (!selected.length) continue;
		output.push(
			'',
			'## ' + title,
			'',
			'| Exercise | Expected | Status | Actual | Diagnostic and exit | Elapsed and method |',
			'| --- | --- | --- | --- | --- | --- |',
		);
		for (const r of selected)
			output.push('| ' + [r.name, r.expected, r.status, r.actual, '', ''].join(' | ') + ' |');
	}
	output.push(
		'',
		'## Follow-up',
		'',
		'- Installation and compatibility',
		'- Diagnostic code and location',
		'- Performance measurement method',
		'- Known limitation or blocker, issue and disposition',
		'- Retest digest and result',
		'- Report suspected vulnerabilities privately. Omit details here.',
		'',
	);
	return output.join('\n');
}
