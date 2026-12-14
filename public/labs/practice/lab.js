import { mountPractice } from './controls.js';
const area = document.getElementById('practice-load');
const exercise = document.createElement('div');
mountPractice(exercise, location.hash === '#hindi' ? 'hi' : 'en');
area.replaceWith(exercise);
