import { mountWriter } from './controls.js';

const area = document.getElementById('project-load');
const editor = document.createElement('div');
mountWriter(editor, location.hash === '#hindi' ? 'hi' : 'en');
area.replaceWith(editor);
