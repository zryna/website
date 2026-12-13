const get = (id) => document.getElementById('lab-' + id);
const moduleHash = '15275256f2823ee8a223b5545738ae63e22f6a07d3e3345b3dd3e0c35e2322af';
const presets = {
	exact: [32, 1, 4],
	miss: [33, 1, 4],
	reverse: [24, 2, 6],
	zero: [0, 0, 0],
};

async function loadProgram() {
	const response = await fetch('/labs/motion/motion-15275256.wasm', {
		credentials: 'omit',
		redirect: 'error',
	});
	if (!response.ok) throw new Error('Module unavailable');
	const bytes = await response.arrayBuffer();
	const hash = await crypto.subtle.digest('SHA-256', bytes);
	const hex = Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('');
	if (hex !== moduleHash) throw new Error('Module identity mismatch');
	const { instance } = await WebAssembly.instantiate(bytes, {});
	return instance.exports;
}

export function parseInteger(text, low = -2147483648, high = 2147483647) {
	if (text.length > 11 || !/^(?:0|-?[1-9][0-9]*)$/.test(text)) return null;
	const number = Number(text);
	return number >= low && number <= high ? number : null;
}

function integer(id, low, high) {
	const field = get(id);
	const number = parseInteger(field.value, low, high);
	field.setAttribute('aria-invalid', String(number === null));
	return number;
}

function updateSum(program) {
	const known = integer('known');
	const total = integer('total');
	if (known === null || total === null) {
		get('missing').textContent = '?';
		get('proof').textContent =
			'Enter whole numbers from −2147483648 to 2147483647, without leading zeros.';
		return;
	}
	const answer = program.missingAddend(known, total);
	const verified = program.sumMatches(known, answer, total);
	get('missing').textContent = String(answer);
	const wrapped = known + answer !== total;
	const term = answer < 0 ? '(' + answer + ')' : answer;
	const relation = wrapped ? '≡' : '=';
	get('proof').textContent = verified
		? `Checked: ${known} + ${term} ${relation} ${total}${wrapped ? ' (modulo 2³²)' : ''}`
		: 'The forward check failed.';
}

function draw(positions) {
	const plot = get('plot');
	plot.replaceChildren();
	function add(name, attrs, text) {
		const el = document.createElementNS('http://www.w3.org/2000/svg', name);
		for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
		if (text) el.textContent = text;
		plot.append(el);
	}

	const low = Math.min(...positions);
	const high = Math.max(...positions);
	const last = positions.length - 1;
	const x = (i) => 78 + (i / last) * 415;
	const y = (value) => (high === low ? 104 : 180 - ((value - low) / (high - low)) * 152);
	for (const value of new Set([low, high])) {
		add('line', { x1: 78, x2: 493, y1: y(value), y2: y(value), class: 'lab-grid' });
		add('text', { x: 70, y: y(value) + 5, 'text-anchor': 'end' }, String(value / 2));
	}
	if (low < 0 && high > 0) {
		add('line', { x1: 78, x2: 493, y1: y(0), y2: y(0), class: 'lab-zero' });
	}
	for (const i of new Set([0, Math.floor(last / 2), last])) {
		add('text', { x: x(i), y: 211, 'text-anchor': 'middle' }, i + 's');
	}
	const points = positions.map((value, i) => x(i) + ',' + y(value)).join(' ');
	add('polyline', { points, class: 'lab-line' });
	const rows = positions.map((value, i) => {
		add('circle', { cx: x(i), cy: y(value), r: last > 25 ? 2.5 : 4.5 });
		const row = document.createElement('tr');
		for (const cell of [i, value, value / 2]) {
			row.insertCell().textContent = String(cell);
		}
		return row;
	});
	get('rows').replaceChildren(...rows);
	get('graph').hidden = false;
	get('table').hidden = false;
}

function updateCart(program) {
	const target = integer('target');
	const accel = integer('accel', -10, 10);
	const time = integer('time', 0, 60);
	get('graph').hidden = true;
	get('table').hidden = true;
	const show = (title, detail) => {
		get('velocity').textContent = title;
		get('result').textContent = detail;
	};
	if (target === null || accel === null || time === null) {
		show(
			'Check the inputs',
			'Use an i32 target, acceleration from −10 to 10 and time from 0 to 60. Use whole numbers without leading zeros.',
		);
		return;
	}
	const velocity = program.initialVelocity(target, accel, time);
	if (velocity === 101) {
		show('No exact hit', `No permitted whole velocity reaches ${target / 2} cm in ${time} s.`);
		return;
	}
	if (velocity === 103) {
		show('Every allowed velocity', 'At zero seconds the cart is at the origin.');
		return;
	}
	if (velocity < -100 || velocity > 100) throw new Error('Unexpected velocity');
	const positions = Array.from({ length: time + 1 }, (_, i) =>
		program.halfCentimeters(velocity, accel, i),
	);
	if (positions.at(-1) !== target) throw new Error('Forward check failed');
	show(`${velocity} cm/s`, `Starting velocity · Verified at ${target / 2} cm after ${time} s.`);
	draw(positions);
}

if (typeof document !== 'undefined') {
	const sum = document.getElementById('sum-lab');
	const cart = document.getElementById('cart-lab');
	function unavailable() {
		sum.disabled = cart.disabled = true;
		get('proof').textContent = get('result').textContent = '';
		get('velocity').textContent = get('missing').textContent = '?';
		get('graph').hidden = get('table').hidden = true;
		get('status').textContent =
			'The verified example could not run. Follow the steps below to reproduce it locally.';
	}

	loadProgram()
		.then((program) => {
			function refresh() {
				try {
					updateSum(program);
					updateCart(program);
				} catch {
					unavailable();
				}
			}
			sum.addEventListener('input', refresh);
			cart.addEventListener('input', refresh);
			for (const button of cart.querySelectorAll('button[data-case]')) {
				button.addEventListener('click', () => {
					[get('target').value, get('accel').value, get('time').value] =
						presets[button.dataset.case];
					refresh();
				});
			}
			get('status').textContent = 'Zryna · WebAssembly running locally';
			sum.disabled = cart.disabled = false;
			refresh();
		})
		.catch(unavailable);
}
