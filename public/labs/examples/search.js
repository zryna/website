const synonyms = {
	addition: 'sum plus missing addend जोड़ गायब संख्या',
	prices: 'total cost notebook pen stationery कीमत गिनती दाम',
	linear: 'exact integer equation unknown find x overflow solve समीकरण पूर्णांक सीमा अज्ञात',
	roots: 'quadratic polynomial multiple integer roots range द्विघात मूल जड़',
	position: 'motion physics time velocity simulation half cm गाड़ी चाल समय गति स्थिति भौतिकी',
	velocity: 'motion physics speed acceleration reach destination गाड़ी चाल गति समय वेग त्वरण',
	readings:
		'measurement predict acceleration fraction simulation motion गाड़ी दूरी अनुमान चाल गति त्वरण भिन्न',
	systems: 'simultaneous equations pair fraction solution two variables रैखिक दो अज्ञात भिन्न',
};

function normalize(text) {
	return text
		.normalize('NFC')
		.toLowerCase()
		.replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 2406))
		.replaceAll('−', '-')
		.replaceAll('×', '*')
		.replaceAll('?', 'x')
		.trim();
}

export function matches(groups, query) {
	if (typeof query !== 'string' || query.length > 96) return [];
	const term = normalize(query);
	const index = /^(?:#|example-)?([0-9]{1,2})$/.exec(term);
	const parts = term.split(/\s+/);
	const compact = term.replaceAll(/\s/g, '');
	const hits = [];
	for (const group of groups) {
		const tags = [group.topic, group.title.en, group.title.hi, synonyms[group.topic]];
		for (const example of group.examples) {
			const { en, hi } = example.explanation;
			const alias = example.name === 'example-01' ? 'x+2=4' : '';
			const fields = [
				...tags,
				alias,
				example.name,
				example.export,
				...example.modules,
				example.expected.type,
				en.problem,
				hi.problem,
				en.task,
				hi.task,
				en.reasoning,
				hi.reasoning,
			];
			const searchable = normalize(fields.join(' '));
			const okay = index
				? Number(index[1]) === Number(example.name.slice(-2))
				: term.includes('=')
					? fields.some((f) => normalize(f).replaceAll(/\s/g, '').includes(compact))
					: parts.every((part) => searchable.includes(part));
			if (okay) hits.push({ group, example });
		}
	}
	return hits;
}
