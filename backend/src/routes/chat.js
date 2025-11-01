import express from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import Chunk from '../models/Chunk.js';
import Chat from '../models/Chat.js';
import File from '../models/File.js';
import Workspace from '../models/Workspace.js';
import { generateAnswer, embedTexts } from '../services/ai.js';
import { detectLanguage } from '../services/languageDetection.js';
import { translateToLanguage, translateText } from '../services/translation.js';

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

		// Auto-detect language if set to 'auto'
		if (language === 'auto') {
			language = detectLanguage(question);
		}

		// Translate user question to English if not already English
		let englishQuestion = question;
		let originalLanguage = language;
		let translationSuccessful = true;
		
		if (language !== 'english' && language !== 'auto') {
			try {
				// Pass source language for better translation accuracy
				const translated = await translateToLanguage(question, 'english', language);
				if (translated && translated.trim() && translated !== question) {
					englishQuestion = translated.trim();
					console.log(`✓ Translated "${question}" from ${language} to English: "${englishQuestion}"`);
				} else {
					console.warn(`⚠ Translation returned empty or same text, using original question`);
					translationSuccessful = false;
				}
			} catch (translateError) {
				console.error('✗ Translation error:', translateError.message);
				console.warn('Using original question for search');
				translationSuccessful = false;
			}
		}

		// Search chunks using English question for better matching
		let contextChunks = [];
		try {
			contextChunks = await searchRelevantChunks(new mongoose.Types.ObjectId(workspaceId), englishQuestion, 6, selectedFileIds);
			console.log(`Found ${contextChunks.length} context chunks with English question`);
		} catch (searchError) {
			console.error('Chunk search error:', searchError);
			contextChunks = [];
		}

		// If no chunks found and translation was used, try searching with original question as fallback
		if (contextChunks.length === 0 && translationSuccessful && language !== 'english' && language !== 'auto') {
			console.log('No chunks found with translated question, trying original question...');
			try {
				const fallbackChunks = await searchRelevantChunks(new mongoose.Types.ObjectId(workspaceId), question, 6, selectedFileIds);
				if (fallbackChunks.length > 0) {
					console.log(`Found ${fallbackChunks.length} chunks with original question`);
					contextChunks = fallbackChunks;
					// Use original question for processing
					englishQuestion = question;
				}
			} catch (fallbackError) {
				console.error('Fallback search error:', fallbackError);
			}
		}

		// Generate answer in English
		let englishAnswer = '';
		let citations = [];
		if (contextChunks.length > 0) {
			const contextText = contextChunks.map((c, i) => `Source ${i + 1}: [p${c.paragraphIndex}]\n${c.text}`).join('\n\n');
			// Enhanced system prompt to ensure comprehensive answers
			const system = `You are DocuMind, an intelligent document assistant. 
Answer the user's question based STRICTLY on the provided sources below.
- Extract and present ALL relevant information from the sources
- Cite your sources as [S# p#] where # is the source number
- If the question cannot be answered from the sources, clearly state: "I don't know based on the selected files."
- Provide detailed and comprehensive answers when information is available`;
			englishAnswer = await generateAnswer(system, [
				{ role: 'user', content: `Question: ${englishQuestion}\n\nSources:\n${contextText}` }
			], 'english');
			for (let i = 0; i < contextChunks.length; i++) {
				const ch = contextChunks[i];
				const file = await File.findById(ch.fileId);
				citations.push({ fileId: file?._id, paragraphIndex: ch.paragraphIndex, textSnippet: ch.text.slice(0, 200) });
			}
		} else {
			const system = 'You are DocuMind, a helpful AI assistant. Provide accurate and helpful responses.';
			englishAnswer = await generateAnswer(system, [{ role: 'user', content: englishQuestion }], 'english');
		}

		// Translate answer back to original language if needed
		let finalAnswer = englishAnswer;
		if (originalLanguage !== 'english' && originalLanguage !== 'auto') {
			try {
				finalAnswer = await translateToLanguage(englishAnswer, originalLanguage);
				console.log(`Translated answer from English to ${originalLanguage}`);
			} catch (translateError) {
				console.warn('Translation error, using English answer:', translateError);
				// Use English answer if translation fails
			}
		}

		let chat;
		if (chatId) {
			chat = await Chat.findById(chatId);
			if (!chat) return res.status(404).json({ error: 'Chat not found' });
		} else {
			chat = await Chat.create({ workspaceId, userId: req.user.userId, title: question.slice(0, 60), messages: [] });
		}
		chat.messages.push({ role: 'user', content: question });
		chat.messages.push({ role: 'assistant', content: finalAnswer, citations });
		await chat.save();

		return res.json({ chatId: chat._id, answer: finalAnswer, citations });
	} catch (e) {
		const status = e?.status || e?.statusCode || 500;
		return res.status(status).json({ error: e.message || 'Server error' });
	}
});

export default router;
