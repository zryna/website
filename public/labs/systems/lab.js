import { drawSystem } from './plot.js';
import { mountSystems } from './controls.js';
import { createSolver } from './solver.js';

const notice = document.getElementById('systems-load');
try {
	const solve = await createSolver(async (file) => {
		const response = await fetch(new URL(file, import.meta.url), { redirect: 'error' });
		if (!response.ok) throw new Error('Module unavailable');
		return response.arrayBuffer();
	});
	const content = document.createElement('div');
	mountSystems(content, solve, drawSystem, location.hash === '#hindi' ? 'hi' : 'en');
	notice.replaceWith(content);
} catch {
	notice.textContent =
		'Cannot load the verified calculation. The worked examples below are still available. गणना लोड नहीं हुई। नीचे दिए उदाहरण पढ़ें।';
}
