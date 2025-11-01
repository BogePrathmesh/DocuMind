export function splitIntoParagraphs(text) {
	return text
		.split(/\n\s*\n+/)
		.map(p => p.trim())
		.filter(Boolean);
}

export function buildChunks(paragraphs, maxChars = 1200) {
	const chunks = [];
	let buffer = '';
	let startIdx = 0;
	for (let i = 0; i < paragraphs.length; i++) {
		const p = paragraphs[i];
		if ((buffer + (buffer ? '\n\n' : '') + p).length > maxChars && buffer) {
			chunks.push({ text: buffer, startParagraphIndex: startIdx, endParagraphIndex: i - 1 });
			buffer = p;
			startIdx = i;
		} else {
			buffer = buffer ? buffer + '\n\n' + p : p;
		}
	}
	if (buffer) chunks.push({ text: buffer, startParagraphIndex: startIdx, endParagraphIndex: paragraphs.length - 1 });
	return chunks;
}














