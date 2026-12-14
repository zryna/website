import { createSolver as equations } from '../equations/solver.js';
import { createSolver as readings } from '../readings/solver.js';
import { createCalculator } from './engine.js';
import { mountCompute } from './controls.js';

const modules = new Map([
	['linear-f36c003f.wasm', './'],
	['equations-0a95f337.wasm', '../equations/'],
	['motion-15275256.wasm', '../motion/'],
	['fit-04af0dbb.wasm', '../readings/'],
]);

async function read(file) {
	if (!modules.has(file)) throw new Error('Unrecognized module');
	const url = new URL(modules.get(file) + file, import.meta.url);
	const response = await fetch(url, { redirect: 'error' });
	if (!response.ok) throw new Error('Module unavailable');
	return response.arrayBuffer();
}

const notice = document.getElementById('compute-load');
try {
	const solve = await createCalculator(read, equations, readings);
	const content = document.createElement('div');
	mountCompute(content, solve, location.hash === '#hindi' ? 'hi' : 'en');
	notice.replaceWith(content);
} catch {
	notice.textContent =
		'Cannot load the verified examples. Read the solution below. गणना लोड नहीं हुई। नीचे हल पढ़ें।';
}
