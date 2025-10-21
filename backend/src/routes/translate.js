import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { generateAnswer } from '../services/ai.js';

const router = express.Router();

router.post('/', requireAuth, async (req, res) => {
	try {
		const { text, targetLang } = req.body;
		if (!text || !targetLang) return res.status(400).json({ error: 'text and targetLang required' });
		const system = `Translate the user's message to ${targetLang}. Keep formatting and meaning.`;
		const translated = await generateAnswer(system, [{ role: 'user', content: text }]);
		return res.json({ translated });
	} catch (e) {
		const status = e?.status || e?.statusCode || 500;
		return res.status(status).json({ error: e.message || 'Server error' });
	}
});

export default router;

