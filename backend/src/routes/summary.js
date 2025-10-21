import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import File from '../models/File.js';
import { generateAnswer } from '../services/ai.js';

const router = express.Router();

router.post('/all', requireAuth, async (req, res) => {
	try {
		const { workspaceId } = req.body;
		if (!workspaceId) return res.status(400).json({ error: 'workspaceId required' });
		const files = await File.find({ workspaceId }).sort({ createdAt: 1 }).limit(50);
		const corpus = files.map(f => `File: ${f.originalName}\n${(f.extractedText||'').slice(0, 6000)}`).join('\n\n---\n\n');
		const system = 'You are DocuMind. Summarize the documents into concise bullet points with key insights and action items. Keep it under 300 words.';
		const answer = await generateAnswer(system, [{ role: 'user', content: corpus || 'No content' }]);
		return res.json({ summary: answer });
	} catch (e) {
		const status = e?.status || e?.statusCode || 500;
		return res.status(status).json({ error: e.message || 'Server error' });
	}
});

export default router;

