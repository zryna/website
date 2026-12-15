const targets = {
	linux: 'x86_64-unknown-linux-gnu.tar.gz',
	windows: 'x86_64-pc-windows-msvc.zip',
};
export function archive(host) {
	if (typeof host !== 'string' || !Object.hasOwn(targets, host))
		throw new Error('Select a supported host');
	return 'zryna-setup-0.1.0-candidate.3-' + targets[host];
}

export function digest(value) {
	return typeof value === 'string' && /^[a-fA-F0-9]{64}$/.test(value.trim())
		? value.trim().toLowerCase()
		: '';
}

export async function hashFile(file, name) {
	const max = name === 'setup.json' ? 1024 ** 2 : 192 * 1024 ** 2;
	if (file.name !== name || file.size < 1 || file.size > max) throw new Error('file');
	const bytes = await file.arrayBuffer();
	if (bytes.byteLength !== file.size) throw new Error('length');
	const hash = await crypto.subtle.digest('SHA-256', bytes);
	return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function match(expected, observed) {
	if (!digest(expected) || !digest(observed)) return 'missing';
	return digest(expected) === digest(observed) ? 'match' : 'mismatch';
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

export function results(host, checks, entries) {
	archive(host);
	const ready =
		checks.length === 2 &&
		[0, 1].every((i) => Array.isArray(checks[i]) && match(...checks[i]) === 'match');
	return exercises.flatMap(([lane, name, , expected], index) => {
		if (lane === 'linux' && host !== 'linux') return [];
		const entry = entries[index];
		const state = outcome(expected, entry);
		const status = lane !== 'checkout' && !ready ? 'blocked' : state;
		const actual =
			entry.status === 'observed' && expected !== undefined && ['pass', 'fail'].includes(status)
				? 'i32 ' + Number(entry.value)
				: '';
		return [
			{
				lane,
				name,
				expected: expected === undefined ? 'See exercise' : 'i32 ' + expected,
				actual,
				status,
			},
		];
	});
}

export function report(host, checks, entries) {
	const rows = results(host, checks, entries);
	const output = [
		'# Private setup pilot draft',
		'',
		'[Fixed exercise](https://github.com/zryna/zryna/blob/b7abfac4a9c67841a5061c6fa8b7b1da3db253ff/docs/BETA_PILOT_KIT.md)',
		'',
		'Review before sharing. Omit secrets, source, logs and private paths.',
		'Enter missing details offline. Self-reported comparisons do not authorize publication.',
		'',
		'Field | Value',
		'--- | ---',
		'UTC draft date | ' + new Date().toISOString().slice(0, 10),
		'Host | ' + host + ' x86-64',
		'Candidate | ' + archive(host),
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
