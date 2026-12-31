import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import { loadRegisteredCompilerLocks } from './compiler-imports.mjs';
import { readBoundedRegular } from './check-bundle.mjs';
import {
	M4_SUPPORT_ROUTE,
	M4_CONFORMANCE_ROUTE,
	MAX_PUBLISHED_HTML_BYTES,
	checkerSourceIdentity,
	boundedPublishedBytes,
	hashResponse,
	loadM4PublishedExpectation,
	verifyRenderedM4Support,
} from './m4-published-content.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PREFIX = '/reference/compiler/next/reference/';
const TUTORIAL_SOURCE_COMMIT = '841c8aee901782c9f7bf442bfe8eb2fe6b7f6446';
const GUIDE_CONTENT = new Map([
	[
		'/guides/pilot/',
		[
			'Setup pilot worksheet',
			'0.1.0-candidate.3',
			'Stop on a mismatch',
			'Save a private draft',
			'Never attach it to a public reply.',
			'रिपोर्ट सार्वजनिक जवाब में न लगाएँ।',
			'हिंदी में जाँच कैसे करें',
		],
	],
	[
		'/guides/balance/',
		[
			'Type an equation',
			'2 + ? = 4',
			'हिंदी में हल',
			'२ + ? = ४',
			'Zryna-Balance/learn.html',
			'node balance.mjs',
			'zryna_roots',
			'590415f8d8820943e751889fa9f34905d8f41fd3dfcffb30b4d8befc4d2c6a73',
			'04bd48a1509a373cf5588f7c4a9e61de3075248fda5377c244f63da3a911df03',
			'0a95f337668e05a2db317694ef1d5b22cf556604e73523d45c757ea0c00f7eef',
		],
	],
	[
		'/guides/examples/',
		[
			'Find a Zryna example',
			'0.2.3 Developer Preview',
			'zryna.example-index.v1',
			'Check one or all',
			'zryna.example-check.v1',
			'node check.mjs --check',
			'एक या सभी सवाल चलाएँ',
			'zryna.examples.v1',
			'missingAddend i32 2',
			'sumMatches true',
			'उदाहरण कैसे पढ़ें',
			'5/4 सेमी प्रति सेकंड',
		],
	],
	[
		'/guides/practice/',
		[
			'Practice with 70 examples',
			'0.2.3 Developer Preview',
			'Zryna-Practice/practice.html',
			'practice-j-01-1',
			'ZRYNA-C1009',
			'पहला सवाल',
			'ba5961581516d058e82ff5761401668b3ef2f83782db9cf097b6e671a543cd16',
		],
	],
	[
		'/guides/projects/',
		[
			'Write and run Zryna',
			'0.2.3 Developer Preview',
			'0decfd2056a77824003e386fcd78839b5b78d6b9',
			'70 examples',
			'first-sum.zip',
			'math-lab',
			'measure-lab',
			'ZRYNA-P4004',
			'शुरुआत',
			'ec1f13836053158cbaf53873474605539de54011965bdf817b04ab69a8e72b77',
		],
	],
	[
		'/guides/systems/',
		[
			'Solve two equations',
			'Zryna-Systems/learn.html',
			'दो समीकरण, दो दाम',
			'2x + y = 50',
			'systemStatus',
			'zryna_system',
			'985bb1fb',
			'03d8e44676a346eaa2b5b35a6cba539cf410be31cb301db11f3f9b6c6bb10266',
			'6a58480c138acd91ea44648f76356087b6a62d323540894c3128f0c7726d2862',
			'cfc65029b0d479a6d7d28d639718bb5cf503f3e6208be3006802b10595322030',
		],
	],
	[
		'/guides/local-tools/',
		[
			'Local calculation tools',
			'स्थानीय गणनाएँ',
			'node serve.mjs',
			'zryna_linear',
			'zryna_fit',
			'3c809976007fd4afabebc426643d815fcf126e5753c354873fbd9ccbc2e83245',
		],
	],
	[
		'/guides/compute/',
		[
			'Solve for an input',
			'Zryna-Compute/learn.html',
			'3 × x + 2 = 8',
			'हिंदी में हल',
			'node solve.mjs',
			'41c36fef',
			'1521b520ccf1e4fc8ca54854f530e2939064f607ba41b1f895cf3feb38f151c4',
			'f36c003f990fb4b54e2f08f64a0e8b27a39557a23a96aaf0212dc09ad8ae5e9c',
			'9288be38ed1e190bb208edec3c22609385392c25c2c03bf5b9903c8ddd21f039',
		],
	],
	[
		'/guides/readings/',
		[
			'Find velocity and acceleration',
			'Zryna-Readings/learn.html',
			'2v + a = 3',
			'हिंदी में हल',
			'node solve.mjs',
			'41c36fef',
			'0eacf5a4d9c9b03882e93d320a97fdedb5ee2bd57e19132dd356a296aee68293',
			'75bc99c96663f15a98e08dec3c9c4e534496831742cae4ae638fc38a469f72a0',
			'04af0dbb8feab981ac73a5117957b867754d864979ab1a45294adb86e761e5ec',
			'9132e2e0d5dcb0171d7120b83dd6ef22d60ca15ce687984103a4c5e04e7a3648',
		],
	],
	[
		'/guides/ganit/',
		[
			'Zryna में गणित और गति',
			'Zryna-Math/learn.html',
			'2 + 2 = 4',
			'1 और 3 सेकंड',
			'node solve.mjs',
			'41c36fef',
			'a3e713768a679ff9e2e509fc358171ce2a4b70f93aec7d49a0c882eda0e6852c',
		],
	],
	[
		'/guides/equations/',
		[
			'Find every integer solution',
			'Choose an example',
			'rootCount',
			'Run the same request offline',
			'41c36fef',
			'webassembly: i32 2',
			'04bd48a1509a373cf5588f7c4a9e61de3075248fda5377c244f63da3a911df03',
			'0a95f337668e05a2db317694ef1d5b22cf556604e73523d45c757ea0c00f7eef',
		],
	],
	[
		'/guides/motion/',
		[
			'Find the missing addend',
			'initialVelocity',
			'41c36fef',
			'09aa0e0366cd89e8f06abca489049c5068150031465b8724c42ac326e332bd1a',
			'webassembly: i32 2',
			'15275256f2823ee8a223b5545738ae63e22f6a07d3e3345b3dd3e0c35e2322af',
		],
	],
]);
export const CONTENT = new Map([
	[
		`${PREFIX}native-provider-migration/`,
		[
			'--provider native',
			'--provider bootstrap',
			'--provider compare',
			'Compilation requires no Node.js or pnpm',
			'separately selected Node',
			'not an authenticated outer production',
		],
	],
	[
		'/reference/compiler-status/',
		['data-ownership-v1', 'manifest v3', 'not production-ready', 'Windows native execution'],
	],
	[
		`${PREFIX}m3-public-profile/`,
		[
			'zryna-data-ownership-v1',
			'Linear32V1',
			'LinuxX8664V1',
			'zryna.trap.bounds-v1',
			'WASI',
			'Components',
			'scalar',
		],
	],
	[
		`${PREFIX}m3-getting-started/`,
		[
			'm3-pair-run-1',
			'javascript: i32 65',
			'javascript: i32 31',
			'javascript: i32 37',
			'corrected-move',
			'create-only',
			'BorrowMut<i32>',
			'clone(text)',
		],
	],
	[`${PREFIX}m3-conformance/`, ['15 scalar cases', '26 injected fault cases', 'M0-M2', 'manifest']],
	[
		`${PREFIX}m6-tooling/`,
		[
			'zryna.m6-source-evidence.v2',
			'reviewed-source-v1',
			'4096 UTF-8 source bytes',
			'512 MiB',
			'1 GiB',
			'Unknown cleanup',
		],
	],
	[
		`${PREFIX}m6-reviewed-source-v2/`,
		[
			'v0.1.0-playground-compiler.3',
			'qualification candidate',
			'10-second whole operation',
			'5-second whole operation',
			'2-second deadline',
		],
	],
	[
		`${PREFIX}m6-conformance/`,
		[
			'server/VSIX 0.5.0',
			'0.1.0-candidate.3',
			'one operation/no queue',
			'independent signature/provenance verification',
		],
	],
]);

export const M4_CONTENT = new Map([
	[M4_SUPPORT_ROUTE, ['static contract', 'not-evaluated', 'Runnable examples', 'M0–M3']],
	[
		M4_CONFORMANCE_ROUTE,
		[
			'12 rows covering six modes on Linux x86-64 and Windows x64',
			'Exact-limit',
			'live publication',
			'not-evaluated',
			'Each new revision needs fresh review and live verification.',
		],
	],
	[
		`${PREFIX}browser-component-v1/`,
		['add(20, 22) === 42', 'browser-component-v1', 'create-only', 'cannot be preempted'],
	],
	[
		`${PREFIX}wasi-command-getting-started/`,
		['command-h1-v1', 'command-pure-1', 'installed-pure-1', '--grant-file', 'MODE'],
	],
	[
		'/reference/compiler/next/examples/wasi-command/',
		['ok(())', 'err(())', 'MODE', 'caller-private'],
	],
	[
		'/reference/compiler/next/examples/wasi-server-status/',
		['server-status-v1', '--listener-approval', 'empty', 'finite'],
	],
	[
		'/reference/compiler/next/examples/wasi-server-clock/',
		['server-clock-status-v1', 'local-clock-denied', 'local-clock-granted', 'C4201'],
	],
]);

export const TUTORIAL_CONTENT = new Map([
	['/tutorial/', ['Developer Preview', 'does not track', 'zryna/zryna#410']],
	['/tutorial/setup/', ['zryna 0.2.1', 'javascript: i32 12', 'package-locked']],
	['/tutorial/values-and-operators/', ['i32', 'bool', 'javascript: bool true']],
	['/tutorial/control-flow/', ['while', 'webassembly: i32 15', 'does not admit for']],
	['/tutorial/functions-and-modules/', ['import { triple }', 'javascript: i32 32']],
	['/tutorial/data-shapes/', ['ZrynaStruct', 'FixedArray<i32, 3>', 'ZrynaEnum']],
	['/tutorial/ownership/', ['clone(first)', 'ZRYNA-M3011']],
	['/tutorial/borrowing/', ['BorrowMut<i32>', 'ZRYNA-M3017']],
	['/tutorial/project/', ['finalScore', 'javascript: i32 15', 'zryna/zryna#410']],
]);

function extractText(node) {
	if (['script', 'style'].includes(node.tagName)) return '';
	if (node.nodeName === '#text') return node.value;
	return (node.childNodes ?? []).map(extractText).join('');
}

function visibleText(html) {
	return extractText(parse(html)).replace(/\s+/g, ' ');
}

const balanceDownload = 'labs/balance/zryna-balance-v1.zip';
const checkDownload = 'labs/examples/zryna-check-0.2.3.zip';
const pilotDownload = 'labs/pilot/zryna-pilot-v1.zip';
const practiceDownload = 'labs/practice/zryna-practice-0.2.3.zip';
const projectsDownload = 'labs/projects/zryna-projects-0.2.3.zip';
const mathDownload = 'labs/ganit/zryna-math-v1.zip';
const readingsDownload = 'labs/readings/zryna-readings-v1.zip';
const systemsDownload = 'labs/systems/zryna-systems-v1.zip';
const toolsDownload = 'labs/compute/zryna-tools-v1.zip';
const computeDownload = 'labs/compute/zryna-compute-v1.zip';

function checkMathDownload(html, path) {
	const links = [];
	function visit(node) {
		if (node.tagName === 'a' && node.attrs.some((a) => a.name === 'download')) {
			links.push(node.attrs.find((a) => a.name === 'href')?.value);
		}
		for (const child of node.childNodes ?? []) visit(child);
	}
	visit(parse(html));
	assert.deepEqual(links, ['/' + path], 'expected one offline math download');
}

function checkLabNotice(route, html) {
	const id = {
		'/guides/motion/': 'lab-status',
		'/guides/equations/': 'eq-load',
		'/guides/balance/': 'balance-load',
		'/guides/pilot/': 'pilot-load',
		'/guides/readings/': 'readings-load',
		'/guides/systems/': 'systems-load',
		'/guides/projects/': 'project-load',
		'/guides/practice/': 'practice-load',
		'/guides/examples/': 'examples-load',
		'/guides/compute/': 'compute-load',
	}[route];
	assert(id, 'missing lab notice identifier');
	const notices = [];
	function visit(node) {
		if (node.attrs?.some((a) => a.name === 'id' && a.value === id)) notices.push(node);
		for (const child of node.childNodes ?? []) visit(child);
	}
	visit(parse(html));
	assert.equal(notices.length, 1, route + ' requires one loading notice');
	assert.match(
		extractText(notices[0]),
		route === '/guides/examples/'
			? /Search needs JavaScript/
			: route === '/guides/pilot/'
				? /worksheet needs JavaScript/
				: route === '/guides/practice/'
					? /exercise book needs JavaScript/
					: route === '/guides/projects/'
						? /editor needs JavaScript/
						: /JavaScript and WebAssembly/,
		route + ' has a detached fallback',
	);
}

export function verifyContent(
	route,
	html,
	sourceCommit,
	manifestDigest,
	rootRoute = '/reference/compiler/next/',
) {
	const text = visibleText(html);
	if (route.startsWith(rootRoute) || route === '/reference/compiler-status/') {
		assert(text.includes(sourceCommit), `${route}: exact compiler commit missing`);
	}
	if (route === '/reference/compiler-status/') {
		assert(text.includes(manifestDigest), `${route}: authenticated manifest digest missing`);
	}
	if (route.startsWith('/tutorial/')) {
		assert(text.includes('0.2.1'), `${route}: release version missing`);
		assert(text.includes(TUTORIAL_SOURCE_COMMIT), `${route}: release source commit missing`);
	}
	for (const marker of GUIDE_CONTENT.get(route) ?? []) {
		assert(text.includes(marker), `${route}: required content missing: ${marker}`);
	}
	if (route === '/guides/readings/') checkMathDownload(html, readingsDownload);
	if (route === '/guides/examples/') checkMathDownload(html, checkDownload);
	if (route === '/guides/pilot/') checkMathDownload(html, pilotDownload);
	if (route === '/guides/practice/') checkMathDownload(html, practiceDownload);
	if (route === '/guides/projects/') checkMathDownload(html, projectsDownload);
	if (route === '/guides/balance/') checkMathDownload(html, balanceDownload);
	if (route === '/guides/systems/') checkMathDownload(html, systemsDownload);
	if (route === '/guides/compute/') checkMathDownload(html, computeDownload);
	if (route === '/guides/ganit/') checkMathDownload(html, mathDownload);
	else if (route === '/guides/local-tools/') checkMathDownload(html, toolsDownload);
	else if (GUIDE_CONTENT.has(route)) checkLabNotice(route, html);
	for (const marker of CONTENT.get(route) ?? []) {
		assert(text.includes(marker), `${route}: required content missing: ${marker}`);
	}
	for (const marker of M4_CONTENT.get(route) ?? []) {
		assert(text.includes(marker), `${route}: required M4 content missing: ${marker}`);
	}
	for (const marker of TUTORIAL_CONTENT.get(route) ?? []) {
		assert(text.includes(marker), `${route}: required tutorial content missing: ${marker}`);
	}
}

export function verifyHeaders(headers) {
	for (const [name, value] of [
		['x-content-type-options', 'nosniff'],
		['x-frame-options', 'DENY'],
		['referrer-policy', 'strict-origin-when-cross-origin'],
		['permissions-policy', 'camera=(), microphone=(), geolocation=()'],
	])
		assert.equal(headers.get(name), value, `security header ${name}`);
}

export function verifyHttpsRedirect(status, location, origin) {
	assert([301, 308].includes(status), 'HTTP must redirect permanently to HTTPS');
	assert(typeof location === 'string' && location.length > 0, 'redirect location required');
	const destination = new URL('/', origin);
	assert.equal(destination.protocol, 'https:');
	const request = new URL(destination);
	request.protocol = 'http:';
	assert.equal(
		new URL(location, request).href,
		destination.href,
		'exact HTTPS destination required',
	);
}

async function verifyLabAssets(origin) {
	for (const asset of [
		'labs/motion/main.zry',
		'labs/motion/lab.js',
		'labs/motion/motion-15275256.wasm',
		'labs/equations/equations.zry',
		'labs/equations/equations-0a95f337.wasm',
		'labs/equations/lab.js',
		'labs/equations/solver.js',
		'labs/equations/solve.mjs',
		'labs/balance/reader.js',
		'labs/pilot/worksheet.js',
		'labs/pilot/record.js',
		pilotDownload,
		'labs/balance/controls.js',
		'labs/balance/lab.js',
		balanceDownload,
		'labs/equations/request.schema.json',
		'labs/equations/requests.jsonl',
		'labs/equations/expected.jsonl',
		'labs/readings/fit.zry',
		'labs/readings/fraction.zry',
		'labs/readings/fit-04af0dbb.wasm',
		'labs/readings/solver.js',
		'labs/readings/controls.js',
		'labs/readings/lab.js',
		'labs/compute/linear.zry',
		'labs/compute/linear-f36c003f.wasm',
		'labs/compute/engine.js',
		'labs/compute/controls.js',
		'labs/compute/lab.js',
		'labs/systems/system.zry',
		'labs/systems/system-cfc65029.wasm',
		'labs/systems/solver.js',
		'labs/systems/controls.js',
		'labs/systems/plot.js',
		'labs/systems/lab.js',
		systemsDownload,
		'labs/projects/lab.js',
		'labs/projects/project.js',
		'labs/projects/controls.js',
		'labs/projects/zip.js',
		projectsDownload,
		'labs/practice/book.js',
		'labs/practice/labels.js',
		'labs/practice/questions.js',
		'labs/practice/results.js',
		'labs/practice/controls.js',
		'labs/practice/lab.js',
		'llms.txt',
		'labs/examples/catalog.js',
		'labs/examples/search.js',
		'labs/examples/lab.js',
		...[
			'index',
			'addition',
			'prices',
			'linear',
			'roots',
			'position',
			'velocity',
			'readings',
			'systems',
		].map((key) => 'labs/examples/0.2.3/' + key + '.json'),
		checkDownload,
		practiceDownload,
		computeDownload,
		toolsDownload,
		readingsDownload,
		mathDownload,
	]) {
		const maxBytes = asset.endsWith('.zip') ? 128 * 1024 : 64 * 1024;
		const expected = await readBoundedRegular(path.join(ROOT, 'public', asset), maxBytes);
		let bytes;
		if (origin) {
			const response = await fetch(new URL(asset, origin), {
				redirect: 'error',
				signal: AbortSignal.timeout(20000),
			});
			assert.equal(response.status, 200, asset);
			verifyHeaders(response.headers);
			if (asset.endsWith('.json'))
				assert.match(response.headers.get('content-type'), /^application\/json(?:;|$)/i);
			if (asset === 'llms.txt')
				assert.match(response.headers.get('content-type'), /^text\/plain(?:;|$)/i);
			if (asset.endsWith('.js')) {
				assert.match(
					response.headers.get('content-type'),
					/^(?:application|text)\/javascript(?:;|$)/i,
				);
			}
			bytes = await boundedPublishedBytes(response, expected.length);
		} else {
			bytes = await readBoundedRegular(path.join(ROOT, 'dist', asset), expected.length);
		}
		assert.equal(hashResponse(bytes), hashResponse(expected), asset);
	}
}

async function run() {
	const [mode, origin] = process.argv.slice(2);
	assert(
		(mode === '--dist' && process.argv.length === 3) ||
			(mode === '--origin' && origin && process.argv.length === 4),
		'use --dist or --origin <URL>',
	);
	if (origin) {
		const base = new URL(origin);
		assert(
			!base.username && !base.password && !base.search && !base.hash && base.pathname === '/',
			'canonical origin without credentials',
		);
		assert(
			base.protocol === 'https:' ||
				(base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)),
			'HTTPS required for deployed content',
		);
	}
	const imports = await loadRegisteredCompilerLocks(ROOT);
	const next = imports.find((entry) => entry.registration.channel === 'next');
	assert(next, 'the next compiler documentation channel must remain registered');
	const m4 = await loadM4PublishedExpectation(ROOT, next);
	const observedAt = new Date().toISOString();
	const responses = [];
	const { checkerWebsiteCommit, checkerWebsiteTree } = checkerSourceIdentity(mode, ROOT);
	await verifyLabAssets(origin);
	const routes = [
		...new Set([
			'/',
			'/guides/getting-started/',
			'/guides/roadmap/',
			'/reference/compiler-status/',
			'/reference/architecture/',
			'/reference/documentation-bundles/',
			...TUTORIAL_CONTENT.keys(),
			...GUIDE_CONTENT.keys(),
			...imports.map((entry) => entry.rootRoute),
			...CONTENT.keys(),
			...M4_CONTENT.keys(),
			M4_SUPPORT_ROUTE,
			M4_CONFORMANCE_ROUTE,
			...imports.flatMap((entry) => entry.lock.documents.map((document) => document.route)),
		]),
	];
	let observedHsts = null;
	let observedHttpRedirect = null;
	for (const route of routes) {
		let html;
		let bytes;
		if (mode === '--dist') {
			bytes = await readBoundedRegular(
				path.join(ROOT, 'dist', route.slice(1), 'index.html'),
				MAX_PUBLISHED_HTML_BYTES,
			);
			responses.push({
				route,
				status: null,
				url: null,
				bytes: bytes.length,
				sha256: hashResponse(bytes),
			});
		} else {
			const url = new URL(route, origin);
			assert(['http:', 'https:'].includes(url.protocol), 'HTTP(S) origin required');
			const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
			assert.equal(response.status, 200, route);
			verifyHeaders(response.headers);
			observedHsts = response.headers.get('strict-transport-security');
			assert(
				response.headers.get('content-type')?.split(';')[0] === 'text/html',
				'HTML response required',
			);
			bytes = await boundedPublishedBytes(response);
			responses.push({
				route,
				url: url.href,
				status: response.status,
				bytes: bytes.length,
				sha256: hashResponse(bytes),
			});
		}
		html = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		if (route === M4_SUPPORT_ROUTE) verifyRenderedM4Support(html, m4);
		if (route === '/reference/documentation-bundles/') {
			const text = visibleText(html);
			for (const value of [
				m4.compilerCommit,
				m4.manifestSha256,
				m4.support.registrySha256,
				m4.matrixSha256,
			]) {
				assert(text.includes(value), 'exact authored compiler publication provenance');
			}
		}
		const imported = imports.find((entry) => route.startsWith(entry.rootRoute));
		const authority = imported ?? next;
		verifyContent(
			route,
			html,
			authority.lock.source.commit,
			authority.lock.manifestSha256,
			authority.rootRoute,
		);
	}
	if (mode === '--origin') {
		const response = await fetch(new URL('/definitely-missing', origin), {
			redirect: 'error',
			signal: AbortSignal.timeout(20000),
		});
		assert.equal(response.status, 404);
		verifyHeaders(response.headers);
	}
	if (mode === '--origin' && new URL(origin).protocol === 'https:') {
		const insecure = new URL('/', origin);
		insecure.protocol = 'http:';
		const redirect = await fetch(insecure, {
			redirect: 'manual',
			signal: AbortSignal.timeout(20000),
		});
		verifyHttpsRedirect(redirect.status, redirect.headers.get('location'), origin);
		observedHttpRedirect = { status: redirect.status, location: redirect.headers.get('location') };
	}

	console.log(
		JSON.stringify({
			sourceCommit: next.lock.source.commit,
			registrySha256: m4.support.registrySha256,
			matrixSha256: m4.matrixSha256,
			lockSha256: m4.lockSha256,
			observedAt,
			checkerWebsiteCommit,
			checkerWebsiteTree,
			observedDeployment: null,
			responses,
			manifestSha256: next.lock.manifestSha256,
			routes: routes.length,
			mode,
			origin: origin ?? null,
			result: 'passed',
			observedHsts,
			observedHttpRedirect,
		}),
	);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await run();
}
