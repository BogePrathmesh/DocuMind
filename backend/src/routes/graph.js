import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import Chunk from '../models/Chunk.js';

const router = express.Router();

function extractEntities(text) {
	// Simple heuristic: capitalized words (not robust; placeholder for NLP)
	const matches = text.match(/\b[A-Z][a-zA-Z]{2,}\b/g) || [];
	return Array.from(new Set(matches)).slice(0, 10);
}

router.get('/', requireAuth, async (req, res) => {
	try {
		const { workspaceId } = req.query;
		const chunks = await Chunk.find({ workspaceId }).sort({ createdAt: -1 }).limit(300);
		const nodeSet = new Map();
		const edgeMap = new Map();
		for (const ch of chunks) {
			const ents = extractEntities(ch.text);
			for (const a of ents) {
				nodeSet.set(a, { id: a, label: a });
				for (const b of ents) {
					if (a === b) continue;
					const key = a < b ? `${a}::${b}` : `${b}::${a}`;
					edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
				}
			}
		}
		const nodes = Array.from(nodeSet.values()).slice(0, 80);
		const edges = Array.from(edgeMap.entries())
			.map(([k, v]) => {
				const [a, b] = k.split('::');
				return { source: a, target: b, value: v };
			})
			.sort((x, y) => y.value - x.value)
			.slice(0, 120);
		return res.json({ nodes, edges });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

export default router;














