import express from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import Chunk from '../models/Chunk.js';
import Chat from '../models/Chat.js';
import File from '../models/File.js';
import Workspace from '../models/Workspace.js';
import { generateAnswer, embedTexts } from '../services/ai.js';

const router = express.Router();

async function getDefaultWorkspaceId(userId) {
	const ws = await Workspace.findOne({ members: userId }).select('_id');
	return ws?._id?.toString() || null;
}

async function searchRelevantChunks(workspaceId, query, limit = 5, fileIds = null) {
	const [queryEmbedding] = await embedTexts([query]);
	const filter = { workspaceId };
	if (Array.isArray(fileIds) && fileIds.length > 0) {
		filter.fileId = { $in: fileIds.map(id => new mongoose.Types.ObjectId(id)) };
	}
	const recent = await Chunk.find(filter).sort({ createdAt: -1 }).limit(400);
	function cosine(a, b) {
		let dot = 0, na = 0, nb = 0;
		for (let i = 0; i < Math.min(a.length, b.length); i++) {
			dot += a[i] * b[i];
			na += a[i] * a[i];
			nb += b[i] * b[i];
		}
		return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
	}
	const scored = recent.map(r => ({ r, score: cosine(r.embedding, queryEmbedding) }));
	scored.sort((x, y) => y.score - x.score);
	return scored.slice(0, limit).map(s => s.r);
}

router.post('/ask', requireAuth, async (req, res) => {
	try {
		let { workspaceId, chatId, question, selectedFileIds, language = 'auto' } = req.body;
		if (!workspaceId) workspaceId = await getDefaultWorkspaceId(req.user.userId);
		if (!workspaceId || !question) return res.status(400).json({ error: 'Missing workspaceId or question' });

		let contextChunks = [];
		try {
			contextChunks = await searchRelevantChunks(new mongoose.Types.ObjectId(workspaceId), question, 6, selectedFileIds);
		} catch (_) {
			contextChunks = [];
		}

		let answer = '';
		let citations = [];
		if (contextChunks.length > 0) {
			const contextText = contextChunks.map((c, i) => `Source ${i + 1}: [p${c.paragraphIndex}]\n${c.text}`).join('\n\n');
			const system = `You are DocuMind. Answer strictly and only from the provided sources. Cite as [S# p#]. If the answer is not contained in sources, reply: "I don't know based on the selected files."`;
			answer = await generateAnswer(system, [
				{ role: 'user', content: `Question: ${question}\n\nSources:\n${contextText}` }
			], language);
			for (let i = 0; i < contextChunks.length; i++) {
				const ch = contextChunks[i];
				const file = await File.findById(ch.fileId);
				citations.push({ fileId: file?._id, paragraphIndex: ch.paragraphIndex, textSnippet: ch.text.slice(0, 200) });
			}
		} else {
			const system = 'You are DocuMind, a helpful AI assistant.';
			answer = await generateAnswer(system, [{ role: 'user', content: question }], language);
		}

		let chat;
		if (chatId) {
			chat = await Chat.findById(chatId);
			if (!chat) return res.status(404).json({ error: 'Chat not found' });
		} else {
			chat = await Chat.create({ workspaceId, userId: req.user.userId, title: question.slice(0, 60), messages: [] });
		}
		chat.messages.push({ role: 'user', content: question });
		chat.messages.push({ role: 'assistant', content: answer, citations });
		await chat.save();

		return res.json({ chatId: chat._id, answer, citations });
	} catch (e) {
		const status = e?.status || e?.statusCode || 500;
		return res.status(status).json({ error: e.message || 'Server error' });
	}
});

export default router;
