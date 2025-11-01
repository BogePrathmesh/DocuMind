import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import File from '../models/File.js';

const router = express.Router();

function extractAlerts(text) {
	const alerts = [];
	const dateRegex = /\b(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\b/g;
	const warnRegex = /\b(expiry|deadline|expires?|due date|warning|urgent)\b/gi;
	let m;
	while ((m = dateRegex.exec(text)) !== null) {
		alerts.push({ type: 'date', value: m[0], index: m.index });
	}
	while ((m = warnRegex.exec(text)) !== null) {
		alerts.push({ type: 'warning', value: m[0], index: m.index });
	}
	return alerts.slice(0, 50);
}

router.get('/', requireAuth, async (req, res) => {
	try {
		const { workspaceId } = req.query;
		const files = await File.find({ workspaceId }).sort({ updatedAt: -1 }).limit(20);
		const items = [];
		for (const f of files) {
			const a = extractAlerts(f.extractedText || '');
			for (const it of a) items.push({ fileId: f._id, fileName: f.originalName, ...it });
		}
		return res.json({ alerts: items.slice(0, 100) });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

export default router;














