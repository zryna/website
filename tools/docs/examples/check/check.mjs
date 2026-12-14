// Run only the fixed examples packaged with this guide.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	closeSync,
	constants,
	fstatSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readdirSync,
	readSync,
	realpathSync,
	rmdirSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, parse, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const formats = ['webassembly', 'javascript'];
const windows = process.platform === 'win32';
const edition = { format: 'zryna.example-check.v1', compiler: '0.2.3' };
const projects = {
	'math-lab': [
		'3b3b9b1da224d07042d0578c3872954078d9815d78c4765d80c5d946e8b97d76',
		'89dd0292cbdd833715064444ba209db5da51a608d1e912f0a6d29e7946f5200d',
	],
	'measure-lab': [
		'b9696155a353431da0aa5c97225d132d9c22d54a5fb5af53337f8bf90d06a202',
		'5154162bef1991cc643e3e160002da1c825e5e81cd4035b211abda83b268e442',
	],
};
const release = {
	linux: {
		inventory: '479b4bf9fb772c7d712787d2de1613a82a857d2595dffee9e41c59ddeb0d0366',
		checksums: 'f7289229e0c56bde06a752f0d4a94bce9640501e3749182d8bfe5bb842f8ed37',
	},
	win32: {
		inventory: '3849b572e8abe7cfe03f0dadc680ee92fc8de6b7a51078d2b7d64b191e8f0edc',
		checksums: '643a52667e235da608df05164de41fb1cc1dff2293a82e1c42bbb7913e4d5482',
	},
};
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function options(args) {
	if (args.length === 1 && ['--check', '--help'].includes(args[0])) return { action: args[0] };
	const [number, folder, target = 'webassembly'] = args;
	assert(args.length === 2 || args.length === 3);
	assert(formats.includes(target));
	assert(number === 'all' || /^(?:[0-9]{1,2}|[०-९]{1,2})$/u.test(number));
	const id =
		number === 'all' ? null : Number(number.replace(/[०-९]/gu, (d) => d.charCodeAt(0) - 0x966));
	assert(id === null || (id >= 1 && id <= 70));
	assert(isAbsolute(folder) && !folder.includes('\0') && !folder.split(/[\\/]/).includes('..'));
	if (windows) assert(/^[A-Za-z]:[\\/]/.test(folder));
	const root = resolve(folder);
	assert(root !== parse(root).root);
	return { action: 'run', id, root, target };
}

function directory(path) {
	const info = lstatSync(path, { bigint: true });
	assert(info.isDirectory() && !info.isSymbolicLink());
	return [info.dev, info.ino];
}

// Compare bytes before using a file's contents. Large runtime files need only a small buffer.
function read(path, { sha256, size, mode }, keep = false) {
	const stat = lstatSync(path);
	assert(stat.isFile() && stat.nlink === 1 && stat.size > 0);
	if (size !== undefined) assert.equal(stat.size, size);
	if (mode !== undefined && !windows) assert.equal(stat.mode & 0o7777, mode);
	if (keep) assert(stat.size <= 256 * 1024);
	const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
	try {
		const info = fstatSync(fd);
		assert(
			info.isFile() && info.ino === stat.ino && info.dev === stat.dev && info.size === stat.size,
		);
		const buffer = Buffer.alloc(keep ? stat.size : Math.min(128 * 1024, stat.size));
		const hash = createHash('sha256');
		let total = 0;
		while (total < stat.size) {
			const offset = keep ? total : 0;
			const count = readSync(fd, buffer, offset, Math.min(buffer.length, stat.size - total));
			assert(count > 0);
			hash.update(buffer.subarray(offset, offset + count));
			total += count;
		}
		assert.equal(hash.digest('hex'), sha256);
		return keep ? buffer : undefined;
	} finally {
		closeSync(fd);
	}
}

// All paths come from pinned lists or are constructed here. Never follow an unexpected entry.
function verifyTree(root, files, empty = []) {
	const dirs = new Map([['', new Set()]]);
	for (const name of [...files.keys(), ...empty]) {
		const parts = name.split('/');
		let parent = '';
		for (const part of parts) {
			dirs.get(parent).add(part);
			parent = parent ? parent + '/' + part : part;
			if (!files.has(parent) && !dirs.has(parent)) dirs.set(parent, new Set());
		}
	}
	for (const [name, entries] of dirs) {
		const path = join(root, name);
		directory(path);
		assert.deepEqual(readdirSync(path).sort(), [...entries].sort());
	}
	for (const [name, record] of files) read(join(root, name), record);
	return [...dirs.keys()].reverse();
}

export function distribution(root) {
	const pins = release[process.platform];
	assert(pins && process.arch === 'x64');
	directory(root);
	assert.equal(realpathSync.native(root), root);
	directory(join(root, 'metadata'));
	const file = 'metadata/inventory.json';
	const record = { sha256: pins.inventory, mode: 0o644 };
	const inventory = JSON.parse(read(join(root, file), record, true));
	const files = new Map(inventory.files.map((item) => [item.path, item]));
	files.set(file, record);
	files.set('metadata/checksums.sha256', { sha256: pins.checksums, mode: 0o644 });
	verifyTree(root, files);
	return join(root, 'bin', windows ? 'zryna.exe' : 'zryna');
}

export function lessons(root) {
	const load = (path, sha256) => read(join(root, path), { sha256 }, true);
	const rows = load(
		'cases.jsonl',
		'73829c7d847e94af22bc1ab56e5ea74f0b14001cefe2d1f63685eaceb18e0825',
	)
		.toString()
		.trimEnd()
		.split('\n')
		.map((line) => JSON.parse(line));
	const pins = JSON.parse(
		load('manifest-pins.json', '3c4d76606d2f70098f7c96dc21b1a770c9442d80dc93938acc0b5c1244b9511a'),
	);
	const sources = new Map();
	for (const [name, [manifest, lock]] of Object.entries(projects)) {
		const folder = join(root, name);
		directory(folder);
		directory(join(folder, 'src'));
		const pkg = load(name + '/zryna.package.json', manifest);
		sources.set(name + '/zryna.package.json', pkg);
		sources.set(name + '/zryna.lock.json', load(name + '/zryna.lock.json', lock));
		for (const item of JSON.parse(pkg).files) {
			const path = name + '/' + item.path;
			sources.set(path, load(path, item.sha256));
		}
	}
	return { rows, pins, sources };
}

export function invocation(row, target) {
	const stem = 'practice-' + target[0] + '-' + row.name.slice(-2) + '-1';
	const outputDir = '.zryna/out/' + stem + '.run';
	const manifest = outputDir + '/zryna-manifest-v2.json';
	const artifact = target + '/' + stem + (target === 'webassembly' ? '.wasm' : '.mjs');
	const args = [
		'run',
		row.entry,
		'--project-root',
		row.project,
		'--profile',
		'control-flow-v1',
		'--target',
		target,
		'--name',
		stem,
		'--export',
		row.export,
		...row.args.map((n) => '--arg=i32:' + n),
		'--json',
	];
	return { outputDir, manifest, artifact, args };
}

export function checkResponse(row, target, reply) {
	const { manifest } = invocation(row, target);
	assert.deepEqual(reply, {
		version: 1,
		command: 'run',
		ok: true,
		manifest,
		results: [{ target, outcome: { kind: 'returned', value: row.expected } }],
		diagnostics: [],
	});
	return reply.results[0].outcome.value;
}

function checkedOutput(row, target, pin, work, files) {
	const { outputDir, manifest, artifact } = invocation(row, target);
	const path = row.project + '/' + manifest;
	const base = dirname(join(work, path));
	for (const name of ['.zryna', '.zryna/out', outputDir]) directory(join(work, row.project, name));
	const data = JSON.parse(read(join(work, path), { sha256: pin }, true));
	const [output] = data.artifacts;
	assert.equal(output.path, artifact);
	assert.deepEqual(data.results, [{ target, outcome: { kind: 'returned', ...row.expected } }]);
	directory(join(base, target));
	read(join(base, artifact), output);
	files.set('work/' + path, { sha256: pin });
	files.set('work/' + row.project + '/' + outputDir + '/' + artifact, output);
	return output.sha256;
}

function call(bin, work, scratch, args) {
	const system = process.env.SystemRoot;
	const env = windows
		? {
				SystemRoot: system,
				WINDIR: system,
				PATH: join(system, 'System32'),
				TEMP: scratch,
				TMP: scratch,
				USERPROFILE: scratch,
			}
		: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8', HOME: scratch, TMPDIR: scratch };
	const result = spawnSync(bin, args, {
		cwd: work,
		env,
		encoding: 'utf8',
		shell: false,
		windowsHide: true,
		timeout: 90000,
		maxBuffer: 256 * 1024,
	});
	assert(!result.error && result.status === 0 && result.stderr.trim() === '');
	return JSON.parse(result.stdout);
}

export function makeWorkspace() {
	const folder = mkdtempSync(join(realpathSync.native(tmpdir()), 'zryna-check-'));
	const identity = directory(folder);
	const work = join(folder, 'work');
	const scratch = join(folder, 'scratch');
	return { folder, identity, work, scratch, files: new Map() };
}

export function stageSources({ work, scratch, files }, sources) {
	mkdirSync(work);
	mkdirSync(scratch);
	for (const [name, data] of sources) {
		const path = join(work, name);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, data, { flag: 'wx' });
		files.set('work/' + name, { sha256: digest(data), size: data.length });
	}
}

export function tidy({ folder, identity, files }) {
	assert.deepEqual(directory(folder), identity);
	const dirs = verifyTree(folder, files, ['scratch']);
	for (const name of files.keys()) unlinkSync(join(folder, name));
	for (const name of dirs) rmdirSync(join(folder, name));
}

export function checkOne(row, target, pin, workspace, reply) {
	const actual = checkResponse(row, target, reply);
	const artifact = checkedOutput(row, target, pin, workspace.work, workspace.files);
	return {
		name: row.name,
		export: row.export,
		args: row.args,
		actual,
		manifestSha256: pin,
		artifactSha256: artifact,
	};
}

export function main(args, home) {
	let stage = 'arguments';
	let workspace, example;
	try {
		const opt = options(args);
		if (opt.action === '--help')
			return {
				...edition,
				ok: true,
				usage: [
					'node check.mjs --check',
					'node check.mjs <1-70|all> <absolute-distribution-folder> [webassembly|javascript]',
				],
			};
		stage = 'examples';
		const { rows, pins, sources } = lessons(home);
		if (opt.action === '--check')
			return { ...edition, ok: true, ran: false, examples: rows.length };
		stage = 'distribution';
		const bin = distribution(opt.root);
		const selected = opt.id === null ? rows : [rows[opt.id - 1]];
		stage = 'workspace';
		workspace = makeWorkspace();
		stageSources(workspace, sources);
		const run = (args) => call(bin, workspace.work, workspace.scratch, args);
		stage = 'package';
		for (const project of new Set(selected.map((r) => r.project))) {
			const resolved = run([
				'package',
				'resolve',
				project,
				'--source-root',
				'.',
				'--mode',
				'frozen',
				'--json',
			]);
			assert(resolved.ok === true && resolved.published === false);
		}
		const { target } = opt;
		const results = [];
		for (const row of selected) {
			example = row.name;
			stage = 'run';
			const reply = run(invocation(row, target).args);
			stage = 'result';
			results.push(checkOne(row, target, pins[row.name][target], workspace, reply));
		}
		example = undefined;
		stage = 'cleanup';
		tidy(workspace);
		return { ...edition, ok: true, ran: true, target, checked: results.length, results };
	} catch {
		const error = { ...edition, ok: false, stage };
		if (example) error.example = example;
		if (workspace) error.temporaryFolder = basename(workspace.folder);
		return error;
	}
}

if (
	import.meta.main ??
	(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
) {
	const report = main(process.argv.slice(2), fileURLToPath(new URL('.', import.meta.url)));
	process.stdout.write(JSON.stringify(report) + '\n');
	if (!report.ok) process.exitCode = 1;
}
