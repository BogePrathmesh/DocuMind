import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import mime from 'mime-types';
import { requireAuth } from '../middleware/auth.js';
import FileModel from '../models/File.js';
import Chunk from '../models/Chunk.js';
import { splitIntoParagraphs, buildChunks } from '../services/chunking.js';
import { embedTexts } from '../services/ai.js';
import Workspace from '../models/Workspace.js';

const router = express.Router();

async function getDefaultWorkspaceId(userId) {
	const ws = await Workspace.findOne({ members: userId }).select('_id');
	return ws?._id?.toString() || null;
}

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
	destination: (req, file, cb) => cb(null, uploadDir),
	filename: (req, file, cb) => {
		const ext = path.extname(file.originalname);
		cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
	}
});
const upload = multer({ storage });

async function parsePdf(buffer) {
	const pdfParse = (await import('pdf-parse-fixed')).default;
	const data = await pdfParse(buffer);
	return data.text || '';
}

router.post('/upload', requireAuth, upload.single('file'), async (req, res) => {
	try {
		let { workspaceId } = req.body;
		if (!workspaceId) workspaceId = await getDefaultWorkspaceId(req.user.userId);
		const file = req.file;
		if (!file) return res.status(400).json({ error: 'No file uploaded' });
		if (!workspaceId) return res.status(400).json({ error: 'No workspace found for user' });
		
		const mimeType = file.mimetype || mime.lookup(file.originalname) || 'application/octet-stream';

		let extractedText = '';
		try {
			if (mimeType === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
				extractedText = await parsePdf(fs.readFileSync(file.path));
			} else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.originalname.toLowerCase().endsWith('.docx')) {
				const data = await mammoth.extractRawText({ path: file.path });
				extractedText = data.value || '';
			} else if (mimeType.startsWith('text/') || file.originalname.toLowerCase().endsWith('.txt')) {
				extractedText = fs.readFileSync(file.path, 'utf8');
			} else {
				return res.status(400).json({ error: 'Unsupported file type. Please upload PDF, DOCX, or TXT files.' });
			}
		} catch (parseError) {
			console.error('File parsing error:', parseError);
			return res.status(400).json({ error: 'Failed to parse file content' });
		}

		const created = await FileModel.create({
			workspaceId,
			userId: req.user.userId,
			originalName: file.originalname,
			mimeType,
			sizeBytes: file.size,
			storagePath: file.path,
			extractedText
		});

		// Only create chunks if we have text content
		if (extractedText.trim()) {
			try {
				const paragraphs = splitIntoParagraphs(extractedText);
				const chunks = buildChunks(paragraphs);
				if (chunks.length > 0) {
					const embeddings = await embedTexts(chunks.map(c => c.text));
					const docs = chunks.map((c, i) => ({
						workspaceId,
						fileId: created._id,
						text: c.text,
						paragraphIndex: c.startParagraphIndex,
						embedding: embeddings[i]
					}));
					await Chunk.insertMany(docs);
				}
		} catch (embedError) {
			console.error('Embedding error:', embedError);
			// If this is a quota error, still proceed without embeddings so upload succeeds
		}
		}

		return res.json({ 
			id: created._id, 
			name: file.originalname,
			size: file.size,
			message: 'File uploaded successfully' 
		});
	} catch (e) {
		console.error('Upload error:', e);
		return res.status(500).json({ error: e.message || 'Upload failed' });
	}
});

router.get('/', requireAuth, async (req, res) => {
	try {
		let { workspaceId } = req.query;
		if (!workspaceId) workspaceId = await getDefaultWorkspaceId(req.user.userId);
		if (!workspaceId) return res.json([]);
		const files = await FileModel.find({ workspaceId }).sort({ createdAt: -1 });
		return res.json(files.map(f => ({
			id: f._id,
			name: f.originalName,
			mimeType: f.mimeType,
			sizeBytes: f.sizeBytes,
			createdAt: f.createdAt
		})));
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

router.get('/:id', requireAuth, async (req, res) => {
	try {
		const { id } = req.params;
		const file = await FileModel.findById(id);
		if (!file) return res.status(404).json({ error: 'File not found' });
		
		// Check if user has access to this file
		const workspace = await Workspace.findById(file.workspaceId);
		if (!workspace || !workspace.members.includes(req.user.userId)) {
			return res.status(403).json({ error: 'Access denied' });
		}
		
		return res.json({
			id: file._id,
			name: file.originalName,
			mimeType: file.mimeType,
			sizeBytes: file.sizeBytes,
			createdAt: file.createdAt,
			extractedText: file.extractedText
		});
	} catch (e) {
		return res.status(500).json({ error: e.message });
	}
});

export default router;
