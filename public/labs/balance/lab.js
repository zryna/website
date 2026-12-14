import { createSolver } from '../equations/solver.js';
import { balance } from './reader.js';
import { mountBalance } from './controls.js';

const notice = document.getElementById('balance-load');

async function readModule(file) {
	const type = file.startsWith('motion-') ? 'motion' : 'equations';
	const url = new URL('../' + type + '/' + file, import.meta.url);
	const response = await fetch(url, { redirect: 'error', credentials: 'omit' });
	if (!response.ok) throw new Error('Unable to load the calculation');
	return response.arrayBuffer();
}

try {
	const solve = await createSolver(readModule);
	const content = document.createElement('div');
	const language = location.hash === '#hindi' || navigator.language.startsWith('hi') ? 'hi' : 'en';
	mountBalance(content, solve, balance, language);
	notice.replaceWith(content);
	window.addEventListener('hashchange', () => {
		if (location.hash === '#hindi' && content.lang !== 'hi')
			content.querySelector('.ba-lang').click();
	});
} catch {
	notice.textContent =
		'Unable to verify the program. Follow the examples below. प्रोग्राम की पुष्टि नहीं हुई। नीचे दिए हल देखें।';
}
