import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import Chat from '../models/Chat.js';
import Workspace from '../models/Workspace.js';

const router = express.Router();

async function ensureWorkspaceId(userId, provided) {
	if (provided) return provided;
	const ws = await Workspace.findOne({ members: userId }).select('_id');
	return ws?._id?.toString() || null;
}

router.get('/chats', requireAuth, async (req, res) => {
	try {
		const workspaceId = await ensureWorkspaceId(req.user.userId, req.query.workspaceId);
		if (!workspaceId) return res.json([]);
		const chats = await Chat.find({ workspaceId, userId: req.user.userId }).sort({ updatedAt: -1 });
		return res.json(chats.map(c => ({ id: c._id, title: c.title, updatedAt: c.updatedAt })));
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.get('/chat/:id', requireAuth, async (req, res) => {
	try {
		const chat = await Chat.findOne({ _id: req.params.id, userId: req.user.userId });
		if (!chat) return res.status(404).json({ error: 'Not found' });
		return res.json({ id: chat._id, title: chat.title, messages: chat.messages });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.delete('/chats', requireAuth, async (req, res) => {
	try {
		const workspaceId = await ensureWorkspaceId(req.user.userId, req.query.workspaceId);
		if (!workspaceId) return res.status(400).json({ error: 'No workspace found' });
		
		await Chat.deleteMany({ workspaceId, userId: req.user.userId });
		return res.json({ message: 'All chat history cleared successfully' });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.delete('/chat/:id', requireAuth, async (req, res) => {
	try {
		const chat = await Chat.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });
		if (!chat) return res.status(404).json({ error: 'Chat not found' });
		return res.json({ message: 'Chat deleted successfully' });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

export default router;
