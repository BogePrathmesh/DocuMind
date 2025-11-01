import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import mime from 'mime-types';
import axios from 'axios';
import { createWorker } from 'tesseract.js';
import sharp from 'sharp';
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

// Supported file extensions
const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.doc', '.txt', '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];

function isValidFileType(filename) {
	const ext = path.extname(filename).toLowerCase();
	return SUPPORTED_EXTENSIONS.includes(ext);
}

// OCR function to extract text from images
async function performOCR(imagePath) {
	try {
		console.log('Starting OCR for image:', imagePath);
		const worker = await createWorker('eng+hin+mar'); // Support English, Hindi, and Marathi
		const { data: { text } } = await worker.recognize(imagePath);
		await worker.terminate();
		console.log('OCR completed. Extracted text length:', text.length);
		return text.trim();
	} catch (error) {
		console.error('OCR error:', error);
		throw new Error('Failed to perform OCR on image');
	}
}

// Convert Google Drive link to direct download URL
function convertGoogleDriveLink(url) {
	try {
		const urlObj = new URL(url);
		
		// Check if it's a Google Drive link
		if (urlObj.hostname.includes('drive.google.com')) {
			// Extract file ID from various Google Drive URL formats
			let fileId = null;
			
			// Format 1: https://drive.google.com/file/d/FILE_ID/view
			// Format 2: https://drive.google.com/file/d/FILE_ID
			const fileMatch = urlObj.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
			if (fileMatch) {
				fileId = fileMatch[1];
			}
			
			// Format 3: https://drive.google.com/open?id=FILE_ID
			if (!fileId && urlObj.searchParams.has('id')) {
				fileId = urlObj.searchParams.get('id');
			}
			
			// Format 4: https://drive.google.com/uc?id=FILE_ID
			if (!fileId && urlObj.pathname === '/uc' && urlObj.searchParams.has('id')) {
				fileId = urlObj.searchParams.get('id');
			}
			
			if (fileId) {
				// Convert to direct download link
				return `https://drive.google.com/uc?export=download&id=${fileId}`;
			}
		}
		
		// Return original URL if not a Google Drive link or couldn't extract file ID
		return url;
	} catch (error) {
		console.warn('Error converting Google Drive link:', error);
		return url; // Return original URL on error
	}
}

// Download file from URL with Google Drive special handling
async function downloadFileFromURL(url, uploadDir) {
	try {
		// Convert Google Drive links to direct download links
		let downloadUrl = convertGoogleDriveLink(url);
		const isGoogleDrive = downloadUrl.includes('drive.google.com');
		
		let response;
		if (isGoogleDrive) {
			// For Google Drive, first check if we need to handle virus scan warning
			// Try direct download first
			try {
				response = await axios({
					url: downloadUrl,
					method: 'GET',
					responseType: 'stream',
					timeout: 60000,
					maxContentLength: 100 * 1024 * 1024,
					maxRedirects: 5,
					headers: {
						'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
						'Accept': '*/*'
					}
				});
			} catch (firstError) {
				// If first attempt fails, try with virus scan bypass
				// Extract file ID and use confirm parameter
				const fileIdMatch = downloadUrl.match(/[&?]id=([a-zA-Z0-9_-]+)/);
				if (fileIdMatch) {
					const fileId = fileIdMatch[1];
					// Use confirm=t to bypass warning for large files
					downloadUrl = `https://drive.google.com/uc?export=download&confirm=t&id=${fileId}`;
					response = await axios({
						url: downloadUrl,
						method: 'GET',
						responseType: 'stream',
						timeout: 60000,
						maxContentLength: 100 * 1024 * 1024,
						maxRedirects: 5,
						headers: {
							'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
							'Accept': '*/*'
						}
					});
				} else {
					throw firstError;
				}
			}
		} else {
			// Regular URL download
			response = await axios({
				url: downloadUrl,
				method: 'GET',
				responseType: 'stream',
				timeout: 30000,
				maxContentLength: 100 * 1024 * 1024,
				maxRedirects: 5,
				headers: {
					'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
				}
			});
		}

		// Get filename from URL or Content-Disposition header
		let filename = path.basename(new URL(url).pathname) || 'download';
		const contentDisposition = response.headers['content-disposition'];
		if (contentDisposition) {
			const match = contentDisposition.match(/filename="?([^"]+)"?/);
			if (match) filename = match[1];
		}

		// Validate file type
		if (!isValidFileType(filename)) {
			throw new Error(`Unsupported file type. Supported formats: ${SUPPORTED_EXTENSIONS.join(', ')}`);
		}

		// Generate unique filename
		const ext = path.extname(filename);
		const uniqueFilename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
		const filePath = path.join(uploadDir, uniqueFilename);

		// Save file
		const writer = fs.createWriteStream(filePath);
		response.data.pipe(writer);

		return new Promise((resolve, reject) => {
			writer.on('finish', () => {
				resolve({ filePath, originalName: filename, size: fs.statSync(filePath).size });
			});
			writer.on('error', reject);
		});
	} catch (error) {
		if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
			throw new Error('Unable to reach the URL. Please check if the URL is valid and accessible.');
		}
		if (error.response && error.response.status === 404) {
			throw new Error('File not found at the provided URL.');
		}
		throw new Error(`Failed to download file from URL: ${error.message}`);
	}
}

router.post('/upload', requireAuth, upload.single('file'), async (req, res) => {
	try {
		let { workspaceId } = req.body;
		if (!workspaceId) workspaceId = await getDefaultWorkspaceId(req.user.userId);
		const file = req.file;
		if (!file) return res.status(400).json({ error: 'No file uploaded' });
		if (!workspaceId) return res.status(400).json({ error: 'No workspace found for user' });
		
		// Validate file type
		if (!isValidFileType(file.originalname)) {
			return res.status(400).json({ 
				error: `Unsupported file type. Supported formats: ${SUPPORTED_EXTENSIONS.join(', ')}` 
			});
		}

		const mimeType = file.mimetype || mime.lookup(file.originalname) || 'application/octet-stream';

		let extractedText = '';
		try {
			const lowerName = file.originalname.toLowerCase();
			
			// Handle PDF files
			if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
				extractedText = await parsePdf(fs.readFileSync(file.path));
			}
			// Handle DOCX files
			else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || lowerName.endsWith('.docx')) {
				const data = await mammoth.extractRawText({ path: file.path });
				extractedText = data.value || '';
			}
			// Handle text files
			else if (mimeType.startsWith('text/') || lowerName.endsWith('.txt')) {
				extractedText = fs.readFileSync(file.path, 'utf8');
			}
			// Handle image files with OCR
			else if (mimeType.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'].some(ext => lowerName.endsWith(ext))) {
				console.log('Processing image file for OCR:', file.originalname);
				
				// Optimize image if needed (resize if too large for better OCR performance)
				let processedImagePath = file.path;
				try {
					const stats = fs.statSync(file.path);
					if (stats.size > 10 * 1024 * 1024) { // If larger than 10MB, resize
						const optimizedPath = file.path + '.optimized.jpg';
						await sharp(file.path)
							.resize(3000, 3000, { fit: 'inside', withoutEnlargement: true })
							.jpeg({ quality: 90 })
							.toFile(optimizedPath);
						processedImagePath = optimizedPath;
					}
				} catch (optimizeError) {
					console.warn('Image optimization failed, proceeding with original:', optimizeError);
				}

				// Perform OCR
				extractedText = await performOCR(processedImagePath);
				
				// Clean up optimized image if created
				if (processedImagePath !== file.path && fs.existsSync(processedImagePath)) {
					fs.unlinkSync(processedImagePath);
				}
			}
			else {
				return res.status(400).json({ 
					error: `Unsupported file type: ${mimeType}. Supported formats: ${SUPPORTED_EXTENSIONS.join(', ')}` 
				});
			}
		} catch (parseError) {
			console.error('File parsing error:', parseError);
			return res.status(400).json({ error: `Failed to parse file content: ${parseError.message}` });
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

// Upload file from URL
router.post('/upload-url', requireAuth, async (req, res) => {
	try {
		let { workspaceId, url } = req.body;
		if (!workspaceId) workspaceId = await getDefaultWorkspaceId(req.user.userId);
		if (!workspaceId) return res.status(400).json({ error: 'No workspace found for user' });
		if (!url || typeof url !== 'string') {
			return res.status(400).json({ error: 'Valid URL is required' });
		}

		// Validate URL format
		try {
			new URL(url);
		} catch (urlError) {
			return res.status(400).json({ error: 'Invalid URL format' });
		}

		// Download file from URL
		let downloadedFile;
		try {
			downloadedFile = await downloadFileFromURL(url, uploadDir);
		} catch (downloadError) {
			return res.status(400).json({ error: downloadError.message });
		}

		const filePath = downloadedFile.filePath;
		const originalName = downloadedFile.originalName;
		const fileSize = downloadedFile.size;
		const mimeType = mime.lookup(originalName) || 'application/octet-stream';

		// Process the downloaded file same as regular upload
		let extractedText = '';
		try {
			const lowerName = originalName.toLowerCase();
			
			if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
				extractedText = await parsePdf(fs.readFileSync(filePath));
			} else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || lowerName.endsWith('.docx')) {
				const data = await mammoth.extractRawText({ path: filePath });
				extractedText = data.value || '';
			} else if (mimeType.startsWith('text/') || lowerName.endsWith('.txt')) {
				extractedText = fs.readFileSync(filePath, 'utf8');
			} else if (mimeType.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'].some(ext => lowerName.endsWith(ext))) {
				console.log('Processing downloaded image file for OCR:', originalName);
				
				// Optimize image if needed
				let processedImagePath = filePath;
				try {
					const stats = fs.statSync(filePath);
					if (stats.size > 10 * 1024 * 1024) {
						const optimizedPath = filePath + '.optimized.jpg';
						await sharp(filePath)
							.resize(3000, 3000, { fit: 'inside', withoutEnlargement: true })
							.jpeg({ quality: 90 })
							.toFile(optimizedPath);
						processedImagePath = optimizedPath;
					}
				} catch (optimizeError) {
					console.warn('Image optimization failed, proceeding with original:', optimizeError);
				}

				extractedText = await performOCR(processedImagePath);
				
				if (processedImagePath !== filePath && fs.existsSync(processedImagePath)) {
					fs.unlinkSync(processedImagePath);
				}
			} else {
				fs.unlinkSync(filePath); // Clean up
				return res.status(400).json({ 
					error: `Unsupported file type. Supported formats: ${SUPPORTED_EXTENSIONS.join(', ')}` 
				});
			}
		} catch (parseError) {
			console.error('File parsing error:', parseError);
			// Clean up downloaded file on error
			if (fs.existsSync(filePath)) {
				try { fs.unlinkSync(filePath); } catch {}
			}
			return res.status(400).json({ error: `Failed to parse file content: ${parseError.message}` });
		}

		const created = await FileModel.create({
			workspaceId,
			userId: req.user.userId,
			originalName,
			mimeType,
			sizeBytes: fileSize,
			storagePath: filePath,
			extractedText
		});

		// Create chunks if we have text content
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
			}
		}

		return res.json({ 
			id: created._id, 
			name: originalName,
			size: fileSize,
			message: 'File uploaded successfully from URL' 
		});
	} catch (e) {
		console.error('URL upload error:', e);
		return res.status(500).json({ error: e.message || 'URL upload failed' });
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
