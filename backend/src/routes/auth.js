import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.post('/signup', async (req, res) => {
	try {
		const { email, password, name } = req.body;
		if (!email || !password || !name) return res.status(400).json({ error: 'Missing fields' });
		const exists = await User.findOne({ email });
		if (exists) return res.status(400).json({ error: 'Email already in use' });
		const passwordHash = await bcrypt.hash(password, 10);
		const user = await User.create({ email, passwordHash, name });
		// Create personal workspace
		const ws = await Workspace.create({ name: `${name}'s Workspace`, ownerId: user._id, members: [user._id] });
		user.memberships.push({ workspaceId: ws._id, role: 'admin' });
		await user.save();
		const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
		return res.json({ token, user: { id: user._id, email: user.email, name: user.name, role: user.role }, workspaces: [{ id: ws._id, name: ws.name }] });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.post('/login', async (req, res) => {
	try {
		const { email, password } = req.body;
		const user = await User.findOne({ email });
		if (!user) return res.status(400).json({ error: 'Invalid credentials' });
		const ok = await bcrypt.compare(password, user.passwordHash);
		if (!ok) return res.status(400).json({ error: 'Invalid credentials' });
		const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
		const workspaces = await Workspace.find({ members: user._id }).select('_id name');
		return res.json({ token, user: { id: user._id, email: user.email, name: user.name, role: user.role }, workspaces: workspaces.map(w => ({ id: w._id, name: w.name })) });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.post('/workspaces', requireAuth, async (req, res) => {
	try {
		const { name } = req.body;
		if (!name) return res.status(400).json({ error: 'Name required' });
		const ws = await Workspace.create({ name, ownerId: req.user.userId, members: [req.user.userId] });
		await User.updateOne(
			{ _id: req.user.userId },
			{ $push: { memberships: { workspaceId: ws._id, role: 'admin' } } }
		);
		return res.json({ id: ws._id, name: ws.name });
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

export default router;














