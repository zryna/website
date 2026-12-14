// Only this drawing uses rounded positions. The answer comes from the verified module.
export function drawSystem(root, coefficients, answer, label) {
	const [a, b, c, d, e, f] = coefficients;
	const lines = [
		[a, b, c],
		[d, e, f],
	].filter(([u, v]) => u || v);
	const anchors = lines.map(([u, v, w]) => {
		const k = w / (u * u + v * v);
		return [u * k, v * k];
	});
	const unique = answer.status === 'one';
	const point = unique ? [answer.x.n / answer.x.d, answer.y.n / answer.y.d] : null;
	const target = point ?? anchors[0] ?? [0, 0];
	let cx = target[0] / 2,
		cy = target[1] / 2;
	let radius = Math.max(0.01, Math.hypot(...target) * 0.86);
	if (!target[0] && !target[1]) radius = 4;
	// A close pair of parallel lines is easiest to see around their midpoint.
	if (answer.status === 'none' && lines.length === 2) {
		const [[p, q], [r, s]] = anchors;
		cx = (p + r) / 2;
		cy = (q + s) / 2;
		radius = Math.hypot(p - r, q - s) * 1.25;
	}
	const scale = 102 / radius;
	const x = (t) => 180 + (t - cx) * scale;
	const y = (t) => 118 - (t - cy) * scale;
	const ns = 'http://www.w3.org/2000/svg';
	function mark(tag, attrs, parent = root) {
		const node = document.createElementNS(ns, tag);
		for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
		parent.append(node);
		return node;
	}
	const plot = mark('svg', { viewBox: '0 0 360 236', role: 'img', 'aria-label': label });
	const line = (x1, y1, x2, y2, type) => mark('line', { x1, y1, x2, y2, class: type }, plot);
	const step = 10 ** Math.floor(Math.log10(radius / 2));
	const units = [1, 2, 5, 10].find((v) => v * step * scale >= 28) * step;
	const startX = Math.ceil((cx - 180 / scale) / units);
	const startY = Math.ceil((cy - 118 / scale) / units);
	for (let i = 0; i < 14; i++) {
		const xv = x((startX + i) * units),
			yv = y((startY + i) * units);
		if (xv <= 360) line(xv, 0, xv, 236, startX + i === 0 ? 'sy-axis' : 'sy-guide');
		if (yv >= 0) line(0, yv, 360, yv, startY + i === 0 ? 'sy-axis' : 'sy-guide');
	}
	// Read the point back on the axes. Keep the exact fractions, even on a small screen.
	if (point) {
		const X = x(point[0]),
			Y = y(point[1]);
		if (Math.abs(Y - y(0)) > 16) line(X, Y, X, y(0), 'sy-project');
		if (Math.abs(X - x(0)) > 16) line(X, Y, x(0), Y, 'sy-project');
	}
	// Project the viewport center onto each line, then extend its tangent in both directions.
	for (const [index, [u, v, w]] of [
		[a, b, c],
		[d, e, f],
	].entries()) {
		if (!u && !v) continue;
		const shift = (w - u * cx - v * cy) / (u * u + v * v);
		const h = 180 + u * shift * scale,
			k = 118 - v * shift * scale;
		const size = 460 / Math.hypot(u, v);
		line(h - v * size, k - u * size, h + v * size, k + u * size, index ? 'sy-second' : 'sy-first');
	}
	if (point) {
		const hit = { cx: x(point[0]), cy: y(point[1]) };
		mark('circle', { ...hit, r: 9, class: 'sy-halo' }, plot);
		mark('circle', { ...hit, r: 4, class: 'sy-point' }, plot);
	}
	const text = (px, py, label) => {
		mark('text', { x: px, y: py }, plot).textContent = label;
	};
	if (point) {
		const [p, q] = [answer.x, answer.y].map(({ n, d }) => (d === 1 ? String(n) : n + '/' + d));
		const X = x(point[0]),
			Y = y(point[1]);
		const label = (tx, ty, value, anchor) => {
			mark('text', { x: tx, y: ty, 'text-anchor': anchor, class: 'sy-tick' }, plot).textContent =
				value;
		};
		if (p.length <= 7 && Math.abs(X - x(0)) > 14 + p.length * 6)
			label(X, y(0) + (point[1] < 0 ? -13 : 23), p, 'middle');
		if (q.length <= 7 && Math.abs(Y - y(0)) > 22)
			label(x(0) + (point[0] < 0 ? 14 : -14), Y + 5, q, point[0] < 0 ? 'start' : 'end');
		if (Math.abs(X - x(0)) > 29 && Math.abs(Y - y(0)) > 28)
			label(x(0) + (point[0] < 0 ? 13 : -13), y(0) + (point[1] < 0 ? -13 : 23), '0', 'middle');
	}
	text(12, 23, 'y ↑');
	text(318, 221, 'x →');
	return units;
}
