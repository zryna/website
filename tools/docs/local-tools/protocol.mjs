// A local, single-purpose stdio example. No remote transport, session storage or extensions.
const modern = '2026-07-28';
const legacy = ['2025-11-25', '2025-06-18'];
const versions = [modern, ...legacy];
const prefix = 'io.modelcontextprotocol/';
const info = { name: 'zryna-calculations', version: '1.0.0' };
const catalogCache = { ttlMs: 60000, cacheScope: 'private' };
const capabilities = { tools: {} };
const instructions =
	'Choose one fixed calculation. Supply plain integer arguments. Inspect status before using a value. Positions labelled half-centimetres count units of 0.5 cm.';
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = (value) => Number.isSafeInteger(value) || typeof value === 'string';
const failure = (id, code, message, data) => ({
	jsonrpc: '2.0',
	id,
	error: { code, message, ...(data ? { data } : {}) },
});
const invalid = (id) => failure(id, -32602, 'Invalid parameters');
const malformed = () => failure(null, -32600, 'Invalid request');
const clientInfo = (info) =>
	object(info) && typeof info.name === 'string' && typeof info.version === 'string';
function problem(message) {
	return { isError: true, content: [{ type: 'text', text: message }] };
}

// Inspect decoded key spellings as well as literal names. Keep recursion bounded
// before using a reviver to reject rounded integers, exponents and negative zero.
function decode(line) {
	const keys = [];
	const tokens = /"(?:[^"\\]|\\.)*"|[{}[\]]/g;
	for (const token of line.matchAll(tokens)) {
		const word = token[0];
		if (word === '[' || word === '{') {
			if (keys.length >= 24) throw Error('Nesting limit');
			keys.push(new Set());
		} else if (word === ']' || word === '}') keys.pop();
		else if (keys.length && /^[ \t]*:/.test(line.slice(token.index + word.length))) {
			const key = JSON.parse(word);
			if (keys.at(-1).has(key)) throw Error('Duplicate member');
			keys.at(-1).add(key);
		}
	}
	return JSON.parse(line, (_key, value, context) => {
		if (typeof value !== 'number') return value;
		return Number.isSafeInteger(value) && /^(?:0|-?[1-9][0-9]*)$/.test(context.source)
			? value
			: NaN;
	});
}

function call(tool, args, solve) {
	const { properties, required } = tool.inputSchema;
	if (Object.keys(args).some((k) => !Object.hasOwn(properties, k)))
		return problem('Unexpected argument. Use only the fields in inputSchema.');
	for (const key of required)
		if (!Object.hasOwn(args, key)) return problem('Missing argument: ' + key);
	for (const [key, n] of Object.entries(args)) {
		const { minimum, maximum } = properties[key];
		if (!Number.isInteger(n) || n < minimum || n > maximum)
			return problem(
				'Use a plain integer for ' + key + ' between ' + minimum + ' and ' + maximum + '.',
			);
	}
	const result = solve(JSON.stringify({ op: tool.name.slice(6), ...args }));
	if (!result.ok)
		return problem(
			result.error.code === 'order' ? 'Use low <= high.' : 'Check the listed input limits.',
		);
	return {
		content: [{ type: 'text', text: JSON.stringify(result) }],
		structuredContent: result,
		isError: false,
	};
}

export function createHandler(tools, solve, clock = () => performance.now()) {
	const byName = new Map(tools.map((t) => [t.name, t]));
	let handshake = 'fresh';
	let credit = 64,
		previous = clock();
	function consume() {
		const now = clock();
		credit = Math.min(64, credit + (Math.max(0, now - previous) * 64) / 1000);
		previous = now;
		if (credit < 1) return false;
		credit--;
		return true;
	}
	return function respond(line) {
		if (line === null) return failure(null, -32700, 'Invalid or oversized frame');
		let request;
		try {
			request = decode(line);
		} catch {
			return failure(null, -32700, 'Invalid or ambiguous JSON');
		}
		if (
			!object(request) ||
			request.jsonrpc !== '2.0' ||
			typeof request.method !== 'string' ||
			Object.hasOwn(request, 'result') ||
			Object.hasOwn(request, 'error')
		)
			return malformed();
		const { id, method, params = {} } = request;
		if (!Object.hasOwn(request, 'id')) {
			if (method === 'notifications/initialized' && handshake === 'pending' && object(params))
				handshake = 'ready';
			return;
		}
		if (!identifier(id)) return malformed();
		if (!object(params) || (params._meta !== undefined && !object(params._meta)))
			return invalid(id);
		const meta = params._meta ?? {};
		const version = meta[prefix + 'protocolVersion'];
		const current = version !== undefined;
		const answer = (result) => ({
			jsonrpc: '2.0',
			id,
			result: current ? { resultType: 'complete', ...result } : result,
		});
		if (current) {
			if (typeof version !== 'string') return invalid(id);
			if (version !== modern)
				return failure(id, -32022, 'Unsupported protocol version', {
					supported: versions,
					requested: version,
				});
			if (!object(meta[prefix + 'clientCapabilities'])) return invalid(id);
			const client = meta[prefix + 'clientInfo'];
			if (client !== undefined && !clientInfo(client)) return invalid(id);
			if (method === 'server/discover')
				return answer({
					...catalogCache,
					supportedVersions: versions,
					capabilities,
					_meta: { [prefix + 'serverInfo']: info },
					instructions,
				});
		} else if (method === 'initialize') {
			if (
				handshake !== 'fresh' ||
				typeof params.protocolVersion !== 'string' ||
				!object(params.capabilities) ||
				!clientInfo(params.clientInfo)
			)
				return invalid(id);
			handshake = 'pending';
			return answer({
				protocolVersion: legacy.includes(params.protocolVersion)
					? params.protocolVersion
					: legacy[0],
				capabilities,
				serverInfo: info,
				instructions,
			});
		} else if (method === 'server/discover' || (method !== 'ping' && handshake !== 'ready'))
			return invalid(id);
		if (method === 'ping') return answer({});
		if (method === 'tools/list') {
			if (params.cursor !== undefined) return invalid(id);
			return answer(current ? { tools, ...catalogCache } : { tools });
		}
		if (method !== 'tools/call') return failure(id, -32601, 'Method not found');
		if (typeof params.name !== 'string' || !byName.has(params.name))
			return failure(id, -32602, 'Unknown calculation');
		const args = params.arguments === undefined ? {} : params.arguments;
		if (!object(args)) return invalid(id);
		if (!consume())
			return answer(problem('Local calculation limit reached. Wait before retrying.'));
		return answer(call(byName.get(params.name), args, solve));
	};
}
