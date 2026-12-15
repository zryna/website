// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { plainM4Support } from './tools/docs/plain-m4-support.mjs';

// https://astro.build/config
export default defineConfig({
	site: 'https://zryna.com',
	integrations: [
		sitemap(),
		starlight({
			expressiveCode: { plugins: [plainM4Support()] },
			title: 'Zryna',
			description:
				'A strict, JavaScript-friendly language designed for JavaScript, WebAssembly, and native targets.',
			favicon: '/favicon.svg',
			customCss: [
				'./src/styles/custom.css',
				'./src/styles/motion.css',
				'./src/styles/equations.css',
				'./src/styles/balance.css',
				'./src/styles/pilot.css',
				'./src/styles/readings.css',
				'./src/styles/systems.css',
				'./src/styles/projects.css',
				'./src/styles/practice.css',
				'./src/styles/examples.css',
				'./src/styles/compute.css',
			],
			head: [
				{
					tag: 'meta',
					attrs: {
						property: 'og:image',
						content: 'https://zryna.com/zryna-social-preview-v2.png',
					},
				},
				{
					tag: 'meta',
					attrs: { property: 'og:image:width', content: '1200' },
				},
				{
					tag: 'meta',
					attrs: { property: 'og:image:height', content: '630' },
				},
				{
					tag: 'meta',
					attrs: { property: 'og:image:alt', content: 'Zryna — one source, three targets' },
				},
				{
					tag: 'meta',
					attrs: { name: 'twitter:card', content: 'summary_large_image' },
				},
				{
					tag: 'meta',
					attrs: {
						name: 'twitter:image',
						content: 'https://zryna.com/zryna-social-preview-v2.png',
					},
				},
			],
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/zryna/zryna' }],
			sidebar: [
				{
					label: 'Tutorial',
					items: [
						{ label: 'Start here', slug: 'tutorial' },
						{ label: '1. Setup and first run', slug: 'tutorial/setup' },
						{ label: '2. Values and operators', slug: 'tutorial/values-and-operators' },
						{ label: '3. Conditions and loops', slug: 'tutorial/control-flow' },
						{ label: '4. Functions and modules', slug: 'tutorial/functions-and-modules' },
						{ label: '5. Data shapes', slug: 'tutorial/data-shapes' },
						{ label: '6. Ownership, moves, and clones', slug: 'tutorial/ownership' },
						{ label: '7. Borrowing', slug: 'tutorial/borrowing' },
						{ label: '8. Study-score project', slug: 'tutorial/project' },
					],
				},
				{
					label: 'Learn',
					items: [
						{ label: 'Getting started', slug: 'guides/getting-started' },
						{ label: 'Write and run Zryna', slug: 'guides/projects' },
						{ label: 'Practice with 70 examples', slug: 'guides/practice' },
						{ label: 'Find an example', slug: 'guides/examples' },
						{ label: 'Interactive math and motion', slug: 'guides/motion' },
						{ label: 'Type an equation', slug: 'guides/balance' },
						{ label: 'Solve for an input', slug: 'guides/compute' },
						{ label: 'Solve two equations', slug: 'guides/systems' },
						{ label: 'Local calculation tools', slug: 'guides/local-tools' },
						{ label: 'Find velocity and acceleration', slug: 'guides/readings' },
						{ label: 'Find every integer solution', slug: 'guides/equations' },
						{ label: 'गणित और गति (हिंदी)', slug: 'guides/ganit' },
						{
							label: 'Run your first programs',
							slug: 'reference/compiler/next/reference/getting-started',
						},
						{
							label: 'Your first M3 programs',
							slug: 'reference/compiler/next/reference/m3-getting-started',
						},
						{
							label: 'M4 support and examples',
							slug: 'reference/compiler/next/reference/m4-support',
						},
						{ label: 'Roadmap', slug: 'guides/roadmap' },
						{ label: 'Setup pilot worksheet', slug: 'guides/pilot' },
					],
				},
				{
					label: 'Reference',
					items: [{ autogenerate: { directory: 'reference' } }],
				},
			],
			lastUpdated: false,
			editLink: {
				baseUrl: 'https://github.com/zryna/website/edit/main/',
			},
		}),
	],
});
