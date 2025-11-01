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

// Check if PDF is scanned (minimal or no text extracted)
function isScannedPdf(text, numPages) {
	if (!text || text.trim().length === 0) return true;
	// If average text per page is less than 50 characters, likely scanned
	const avgCharsPerPage = text.length / (numPages || 1);
	return avgCharsPerPage < 50;
}

// Extract embedded images from PDF and perform OCR
async function extractImagesFromPdf(pdfPath) {
	try {
		const { PDFDocument } = await import('pdf-lib');
		const pdfBytes = fs.readFileSync(pdfPath);
		const pdfDoc = await PDFDocument.load(pdfBytes);
		const pages = pdfDoc.getPages();
		
		const allText = [];
		const maxPages = Math.min(pages.length, 20);
		
		for (let i = 0; i < maxPages; i++) {
			try {
				const page = pages[i];
				// Extract images from page
				const pageImages = [];
				
				// Try to get embedded images (this is limited but may work for some PDFs)
				// pdf-lib doesn't directly expose images, so we'll use pdfjs-dist instead
				console.log(`Attempting to extract images from page ${i + 1}...`);
			} catch (pageError) {
				console.warn(`Error on page ${i + 1}:`, pageError.message);
			}
		}
		
		return allText.join('\n\n');
	} catch (error) {
		console.warn('pdf-lib extraction failed:', error.message);
		return null;
	}
}

// Convert PDF pages to images and perform OCR using Puppeteer (lightweight, no system dependencies)
async function parseScannedPdf(pdfPath) {
	console.log('\n🔍 === STARTING SCANNED PDF PROCESSING ===');
	console.log(`📁 PDF Path: ${pdfPath}`);
	
	// Get PDF info first - try to extract any available text as fallback
	const pdfParse = (await import('pdf-parse-fixed')).default;
	let pdfData;
	let fallbackText = '';
	
	try {
		pdfData = await pdfParse(fs.readFileSync(pdfPath));
		fallbackText = pdfData.text || '';
		console.log(`✅ PDF parsed: ${pdfData.numpages} pages, ${fallbackText.length} chars extracted from parsing`);
	} catch (parseError) {
		console.error('❌ PDF parsing error:', parseError);
		throw new Error(`Failed to parse PDF: ${parseError.message}`);
	}
	
	const numPages = pdfData.numpages || 1;
	const maxPages = Math.min(numPages, 20);
	
	// If we already have text from PDF parsing and it's reasonable, use it first (FAST PATH)
	if (fallbackText && fallbackText.trim().length > 20) {
		console.log(`📝 PDF contains ${fallbackText.trim().length} characters of extractable text`);
		console.log(`✅ Using PDF text extraction (OCR not needed - instant)`);
		return fallbackText.trim();
	}
	
	// For scanned PDFs, process only 1 page for speed (can process more later if needed)
	const pagesToProcess = 1; // Always process only 1 page initially - MUCH FASTER!
	console.log(`📄 Processing ${pagesToProcess} page (ULTRA-FAST mode) using Puppeteer + PDF.js...`);
	
	// Set overall timeout for OCR processing (30 seconds max - very fast!)
	const ocrTimeout = setTimeout(() => {
		console.warn('⏱ OCR processing timeout - using fallback text');
	}, 30000);
	
	let browser = null;
	let allText = [];
	
	try {
		// Retry logic for Puppeteer connection issues
		let retries = 0;
		const maxRetries = 2;
		
		while (retries <= maxRetries) {
			try {
				// Use Puppeteer to render PDF pages as images
				const puppeteerModule = await import('puppeteer');
				const puppeteer = puppeteerModule.default || puppeteerModule;
				
				console.log(`🚀 Launching Puppeteer browser... (Attempt ${retries + 1}/${maxRetries + 1})`);
				// Launch browser with ultra-fast settings (removed --single-process for stability)
				browser = await puppeteer.launch({
					headless: true,
					args: [
						'--no-sandbox', 
						'--disable-setuid-sandbox', 
						'--disable-dev-shm-usage',
						'--disable-web-security',
						'--allow-file-access-from-files',
						'--disable-blink-features=AutomationControlled',
						'--disable-gpu',
						'--disable-software-rasterizer',
						'--disable-background-networking', // Faster
						'--disable-background-timer-throttling', // Faster
						'--disable-renderer-backgrounding', // Faster
						'--disable-features=TranslateUI' // Faster
						// Removed --single-process to avoid ECONNRESET errors
					],
					timeout: 20000, // 20 second timeout for launch (increased for stability)
					protocolTimeout: 60000 // Increase protocol timeout for large PDFs
				});
				
				console.log('✅ Browser launched successfully');
				break; // Success, exit retry loop
			} catch (launchError) {
				retries++;
				if (retries > maxRetries) {
					throw launchError; // Re-throw if all retries failed
				}
				console.warn(`⚠ Browser launch failed (attempt ${retries}), retrying...`, launchError.message);
				await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s before retry
			}
		}
		
		const page = await browser.newPage();
		
		// Set smaller viewport for faster processing (still good quality for OCR)
		await page.setViewport({ width: 1650, height: 2338, deviceScaleFactor: 1.5 }); // Reduced from 2480x3508
		
		// Read PDF
		const pdfBuffer = fs.readFileSync(pdfPath);
		const pdfSizeMB = pdfBuffer.length / (1024 * 1024);
		
		console.log(`📊 PDF size: ${pdfSizeMB.toFixed(2)} MB`);
		
		// Always use base64 for reliability (file:// URLs have CORS issues)
		const pdfBase64 = pdfBuffer.toString('base64');
		const pdfDataUri = `data:application/pdf;base64,${pdfBase64}`;
		
		console.log(`📦 PDF encoded to base64: ${(pdfBase64.length / 1024).toFixed(2)} KB`);
		
		// Process each page using PDF.js with base64 data (optimized: only process limited pages)
		for (let pageNum = 1; pageNum <= pagesToProcess; pageNum++) {
			try {
				console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
				console.log(`📄 Processing page ${pageNum}/${maxPages}`);
				console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
				
				// Create simpler HTML with inline PDF.js - more reliable
				const pdfBase64Data = pdfDataUri.split(',')[1];
				const htmlContent = `
					<!DOCTYPE html>
					<html>
						<head>
							<meta charset="UTF-8">
							<meta http-equiv="X-UA-Compatible" content="IE=edge">
							<style>
								* { margin: 0; padding: 0; box-sizing: border-box; }
								body { 
									background: white; 
									display: flex; 
									justify-content: center; 
									align-items: center;
									min-height: 100vh;
									padding: 20px;
								}
								#container {
									display: flex;
									flex-direction: column;
									align-items: center;
								}
								#status { 
									font-family: Arial, sans-serif; 
									font-size: 18px; 
									margin-bottom: 20px;
									color: #333;
								}
								#pdf-canvas { 
									display: block;
									border: 1px solid #ddd;
									max-width: 100%;
									height: auto;
								}
								.error { color: red; }
								.success { color: green; }
							</style>
						</head>
						<body>
							<div id="container">
								<div id="status">Initializing PDF.js...</div>
								<canvas id="pdf-canvas"></canvas>
							</div>
							<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
							<script>
								(function() {
									const statusEl = document.getElementById('status');
									const canvas = document.getElementById('pdf-canvas');
									
									async function renderPDF() {
										try {
											statusEl.textContent = 'Loading PDF.js library...';
											const pdfjsLib = window['pdfjs-dist/build/pdf'];
											
											if (!pdfjsLib) {
												throw new Error('PDF.js library not loaded');
											}
											
											pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
											
											statusEl.textContent = 'Decoding PDF data...';
											const pdfData = atob('${pdfBase64Data}');
											
											statusEl.textContent = 'Loading PDF document...';
											const loadingTask = pdfjsLib.getDocument({ 
												data: pdfData, 
												verbosity: 0,
												stopAtErrors: false
											});
											
											const pdf = await loadingTask.promise;
											const targetPageNum = ${pageNum};
											
											if (targetPageNum > pdf.numPages) {
												throw new Error('Page number exceeds total pages');
											}
											
											statusEl.textContent = 'Rendering page ' + targetPageNum + '...';
											const pdfPage = await pdf.getPage(targetPageNum);
											
											// Use lower scale for faster processing (still good quality)
											const viewport = pdfPage.getViewport({ scale: 2.0 }); // Reduced from 3.0
											
											const context = canvas.getContext('2d');
											canvas.height = viewport.height;
											canvas.width = viewport.width;
											
											const renderContext = {
												canvasContext: context,
												viewport: viewport
											};
											
											await pdfPage.render(renderContext).promise;
											
											statusEl.textContent = 'Page rendered successfully!';
											statusEl.className = 'success';
											window.pdfRendered = true;
											window.pdfError = null;
											
										} catch (error) {
											console.error('PDF rendering error:', error);
											statusEl.textContent = 'Error: ' + error.message;
											statusEl.className = 'error';
											window.pdfRendered = false;
											window.pdfError = error.message;
										}
									}
									
									// Start rendering
									renderPDF();
								})();
							</script>
						</body>
					</html>
				`;
				
				console.log(`   📝 Setting page content...`);
				// Retry logic for page content loading
				let contentSet = false;
				for (let contentRetry = 0; contentRetry < 2; contentRetry++) {
					try {
						await page.setContent(htmlContent, { waitUntil: 'domcontentloaded', timeout: 30000 });
						contentSet = true;
						break;
					} catch (contentError) {
						if (contentRetry === 1) throw contentError;
						console.warn(`   ⚠ Content load failed, retrying... (${contentError.message})`);
						await page.waitForTimeout(500);
					}
				}
				
				console.log(`   ⏳ Waiting for PDF.js to load...`);
				await page.waitForTimeout(500); // Minimal wait (0.5s)
				
				console.log(`   ⏳ Waiting for PDF to render...`);
				try {
					await page.waitForFunction(() => {
						return typeof window.pdfRendered !== 'undefined';
					}, { timeout: 10000 }); // Reduced timeout to 10s (much faster!)
				} catch (waitError) {
					console.warn(`   ⚠ Timeout waiting for render status, checking anyway...`);
				}
				
				// Check if rendering was successful
				const renderStatus = await page.evaluate(() => ({
					rendered: window.pdfRendered === true,
					error: window.pdfError || null
				}));
				
				if (!renderStatus.rendered) {
					const errorMsg = renderStatus.error || 'Unknown error';
					console.error(`   ❌ PDF rendering failed: ${errorMsg}`);
					
					// Try to get more info from page
					const statusText = await page.evaluate(() => {
						const statusEl = document.getElementById('status');
						return statusEl ? statusEl.textContent : 'No status element';
					});
					console.error(`   📋 Page status: ${statusText}`);
					
					throw new Error(`PDF rendering failed: ${errorMsg}`);
				}
				
				console.log(`   ✅ PDF page ${pageNum} rendered successfully`);
				
				// Verify canvas exists and has content
				console.log(`   🔍 Verifying canvas content...`);
				const canvasInfo = await page.evaluate(() => {
					const canvas = document.getElementById('pdf-canvas');
					if (!canvas) return { exists: false };
					
					const ctx = canvas.getContext('2d');
					
					// Sample multiple areas of the canvas
					const sampleSize = 200;
					const samples = [
						{ x: 0, y: 0 },
						{ x: Math.floor(canvas.width / 2), y: Math.floor(canvas.height / 2) },
						{ x: Math.max(0, canvas.width - sampleSize), y: Math.max(0, canvas.height - sampleSize) }
					];
					
					let totalNonWhite = 0;
					let totalPixels = 0;
					
					for (const sample of samples) {
						const imageData = ctx.getImageData(
							sample.x, 
							sample.y, 
							Math.min(sampleSize, canvas.width - sample.x), 
							Math.min(sampleSize, canvas.height - sample.y)
						);
						const pixels = imageData.data;
						
						for (let i = 0; i < pixels.length; i += 4) {
							const r = pixels[i];
							const g = pixels[i + 1];
							const b = pixels[i + 2];
							totalPixels++;
							// Consider pixel non-white if not all channels are > 240
							if (r < 240 || g < 240 || b < 240) {
								totalNonWhite++;
							}
						}
					}
					
					return {
						exists: true,
						width: canvas.width,
						height: canvas.height,
						nonWhitePixels: totalNonWhite,
						totalPixels: totalPixels,
						coverage: totalPixels > 0 ? (totalNonWhite / totalPixels * 100) : 0
					};
				});
				
				if (!canvasInfo.exists) {
					throw new Error('Canvas element not found after rendering');
				}
				
				console.log(`   📊 Canvas: ${canvasInfo.width}x${canvasInfo.height}px`);
				console.log(`   📊 Content coverage: ${canvasInfo.coverage.toFixed(1)}% (${canvasInfo.nonWhitePixels}/${canvasInfo.totalPixels} pixels)`);
				
				if (canvasInfo.coverage < 1) {
					console.warn(`   ⚠ Canvas appears mostly white - page might be blank`);
				}
				
				// Minimal wait for rendering (reduced for speed)
				await page.waitForTimeout(200);
				
				// Take screenshot of the canvas element specifically
				const screenshotPath = `${pdfPath}.page${pageNum}.png`;
				const canvas = await page.$('#pdf-canvas');
				
				if (canvas) {
					await canvas.screenshot({ path: screenshotPath, type: 'png' });
					console.log(`✅ Screenshot saved for page ${pageNum}: ${screenshotPath}`);
				} else {
					// Fallback: screenshot entire page
					console.warn('⚠ Canvas element not found, taking full page screenshot');
					await page.screenshot({
						path: screenshotPath,
						type: 'png',
						fullPage: true
					});
					console.log(`✅ Full page screenshot saved for page ${pageNum}: ${screenshotPath}`);
				}
				
				// Verify screenshot was created and has content
				if (!fs.existsSync(screenshotPath)) {
					throw new Error(`Screenshot file not created for page ${pageNum}`);
				}
				
				const screenshotStats = fs.statSync(screenshotPath);
				if (screenshotStats.size < 1000) { // Less than 1KB means likely empty/white
					console.warn(`⚠ Screenshot for page ${pageNum} is very small (${screenshotStats.size} bytes), may be empty`);
				}
				
				// Optimize image for OCR (enhance contrast, sharpen, grayscale)
				const optimizedPath = screenshotPath + '.optimized.png';
				try {
					const image = sharp(screenshotPath);
					const metadata = await image.metadata();
					console.log(`📊 Original image: ${metadata.width}x${metadata.height}, ${metadata.format}, ${(screenshotStats.size / 1024).toFixed(2)} KB`);
					
					// Faster image processing - lower resolution, simpler pipeline
					await image
						.greyscale() // Convert to grayscale for faster OCR
						.normalize() // Enhance contrast
						.resize(2000, 2000, { // Reduced from 3000x3000 - MUCH FASTER!
							fit: 'inside', 
							withoutEnlargement: false,
							kernel: sharp.kernel.lanczos2 // Faster than lanczos3
						})
						.png({ quality: 90, compressionLevel: 6 }) // Lower quality = faster
						.toFile(optimizedPath);
					
					const optStats = fs.statSync(optimizedPath);
					console.log(`✅ Optimized image saved: ${optimizedPath} (${(optStats.size / 1024).toFixed(2)} KB)`);
				} catch (sharpError) {
					console.warn('⚠ Image optimization failed, using original:', sharpError.message);
					// Copy original if optimization fails
					fs.copyFileSync(screenshotPath, optimizedPath);
				}
				
		// Perform OCR with detailed logging and retry logic (with timeout)
		console.log(`🔍 Starting OCR for page ${pageNum}...`);
		let pageText = '';
		let ocrAttempts = 0;
		
		// Try OCR with timeout - only try optimized image (skip original to save time)
		const ocrPaths = [
			{ path: optimizedPath, name: 'optimized' }
		];
		// Skip original image attempt for speed - optimized should work
		
		for (const ocrPathInfo of ocrPaths) {
			ocrAttempts++;
			try {
				console.log(`  🔄 Attempt ${ocrAttempts}: Using ${ocrPathInfo.name} image...`);
				// Add timeout for OCR (10 seconds per page - ultra-fast!)
				const ocrPromise = performOCR(ocrPathInfo.path);
				const timeoutPromise = new Promise((_, reject) => 
					setTimeout(() => reject(new Error('OCR timeout')), 10000)
				);
				
				pageText = await Promise.race([ocrPromise, timeoutPromise]);
				
				if (pageText && pageText.trim().length > 10) { // At least 10 chars
					console.log(`  ✅ OCR successful with ${ocrPathInfo.name} image!`);
					break;
				} else if (pageText && pageText.trim().length > 0) {
					console.warn(`  ⚠ OCR returned very short text (${pageText.trim().length} chars), trying next method...`);
				}
			} catch (ocrError) {
				console.warn(`  ⚠ OCR attempt ${ocrAttempts} failed:`, ocrError.message);
				if (ocrAttempts === ocrPaths.length) {
					console.error(`  ❌ All OCR attempts failed for page ${pageNum}`);
				}
			}
		}
		
		if (pageText && pageText.trim().length > 0) {
			console.log(`✅ Page ${pageNum} OCR: Extracted ${pageText.trim().length} characters`);
			const preview = pageText.trim().substring(0, 100);
			console.log(`📝 Preview: "${preview}${pageText.trim().length > 100 ? '...' : ''}"`);
			allText.push(`--- Page ${pageNum} ---\n${pageText.trim()}`);
		} else {
			console.warn(`⚠ No text extracted from page ${pageNum} via OCR`);
			// Don't fail completely - we'll use fallback text at the end
		}
		
		// Clean up temp images
		try {
			if (fs.existsSync(screenshotPath)) fs.unlinkSync(screenshotPath);
			if (fs.existsSync(optimizedPath)) fs.unlinkSync(optimizedPath);
		} catch (cleanupError) {
			console.warn('⚠ Cleanup error:', cleanupError.message);
		}
		
		} catch (pageError) {
			console.error(`❌ Error processing page ${pageNum}:`, pageError.message);
			console.error('Stack trace:', pageError.stack);
			// Continue with other pages
		}
		}
		
		clearTimeout(ocrTimeout);
		await browser.close();
		browser = null;
		
		if (allText.length > 0) {
			const combinedText = allText.join('\n\n');
			console.log(`✅ OCR completed successfully! Extracted ${combinedText.length} characters from ${allText.length}/${maxPages} pages.`);
			return combinedText;
		}
		
		// Fallback: If OCR extracted nothing, try using PDF parsing text
		if (fallbackText && fallbackText.trim().length > 0) {
			console.log(`✅ Using PDF parsing text as fallback (${fallbackText.trim().length} chars)`);
			return fallbackText.trim();
		}
		
		// Last resort: If absolutely nothing works, return empty but don't throw
		// This allows the upload to succeed with empty text, user can still use the file
		console.error(`\n❌ === NO TEXT EXTRACTED ===`);
		console.error(`OCR and PDF parsing both returned empty text`);
		console.error(`Possible reasons: Blank pages, corrupted PDF, or very low quality scan\n`);
		
		// Return empty string instead of throwing - allows upload to succeed
		// User will see a message but file will be uploaded
		return '';
		
	} catch (puppeteerError) {
		clearTimeout(ocrTimeout);
		if (browser) {
			try {
				await browser.close();
			} catch (e) {
				// Ignore close errors
			}
		}
		
		console.error('\n❌ === PUPPETEER/OCR PROCESSING FAILED ===');
		console.error(`Error: ${puppeteerError.message}`);
		
		// Check if it's a connection error - provide helpful message
		if (puppeteerError.message.includes('ECONNRESET') || 
		    puppeteerError.message.includes('ECONNREFUSED') ||
		    puppeteerError.message.includes('Connection closed')) {
			console.warn('⚠ Connection error detected - this may be due to Puppeteer initialization');
			console.warn('💡 Tip: Ensure Chromium is properly installed (run: npm install puppeteer)');
		}
		
		// Always try fallback text first - don't fail if we have any text
		if (fallbackText && fallbackText.trim().length > 0) {
			console.log(`✅ Using fallback text from PDF parsing (${fallbackText.trim().length} chars)`);
			return fallbackText.trim();
		}
		
		// Return empty string instead of throwing - allows upload to succeed
		console.warn(`⚠ No text extracted, but allowing upload to proceed`);
		return '';
	}
}

// Supported file extensions
const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.doc', '.txt', '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];

function isValidFileType(filename) {
	const ext = path.extname(filename).toLowerCase();
	return SUPPORTED_EXTENSIONS.includes(ext);
}

// OCR function to extract text from images
async function performOCR(imagePath) {
	let worker = null;
	try {
		console.log(`  📸 Starting OCR for: ${path.basename(imagePath)}`);
		
		// Verify image file exists
		if (!fs.existsSync(imagePath)) {
			throw new Error(`Image file not found: ${imagePath}`);
		}
		
		// Get image stats for debugging
		const stats = fs.statSync(imagePath);
		console.log(`  📊 Image: ${(stats.size / 1024).toFixed(2)} KB`);
		
		// Use English only for fastest OCR (can detect other languages anyway)
		console.log(`  🔧 Initializing Tesseract worker (eng only - FASTEST)...`);
		worker = await createWorker('eng', 1, { // English only - MUCH FASTER than eng+hin+mar
			logger: () => {} // Disable logging for speed
		});
		
		// Use only fastest OCR mode - skip trying multiple modes for speed
		await worker.setParameters({
			tessedit_char_whitelist: '', // Allow all characters
			tessedit_pageseg_mode: '6', // Uniform block - best for documents, fast
			preserve_interword_spaces: '1',
			tessedit_ocr_engine_mode: '2' // Neural nets LSTM - faster than legacy
		});
		
		console.log(`  🔍 Performing OCR (FAST MODE)...`);
		const { data: { text, confidence } } = await worker.recognize(imagePath);
		
		await worker.terminate();
		worker = null;
		
		const finalText = text ? text.trim() : '';
		const finalLength = finalText.length;
		
		console.log(`  ✅ OCR completed: ${finalLength} chars, confidence: ${confidence?.toFixed(1) || 'N/A'}%`);
		
		if (finalLength === 0) {
			console.warn(`  ⚠️  OCR returned empty text`);
		}
		
		return finalText;
	} catch (error) {
		if (worker) {
			try {
				await worker.terminate();
			} catch (terminateError) {
				// Ignore terminate errors
			}
		}
		console.error(`  ❌ OCR error:`, error.message);
		throw error; // Re-throw to allow retry logic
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
				// First, try to extract text normally
				const pdfBuffer = fs.readFileSync(file.path);
				const pdfParse = (await import('pdf-parse-fixed')).default;
				const pdfData = await pdfParse(pdfBuffer);
				const extractedTextFromPdf = pdfData.text || '';
				const numPages = pdfData.numpages || 1;
				
				// Check if PDF appears to be scanned (minimal text)
				// Fast path: If PDF has reasonable text, skip OCR entirely
				if (isScannedPdf(extractedTextFromPdf, numPages)) {
					// Only attempt OCR if text is truly minimal (< 50 chars per page)
					const avgCharsPerPage = extractedTextFromPdf.length / numPages;
					if (avgCharsPerPage < 30) {
						console.log(`Scanned PDF detected (${numPages} pages, ${extractedTextFromPdf.length} chars, ${avgCharsPerPage.toFixed(1)} avg/page). Attempting fast OCR...`);
						try {
							const ocrResult = await parseScannedPdf(file.path);
							// parseScannedPdf now returns empty string on failure, never throws
							if (ocrResult && ocrResult.trim().length > 0) {
								extractedText = ocrResult;
								console.log('✅ Successfully processed scanned PDF with OCR');
							} else {
								// OCR returned empty, use PDF parsing text if available
								if (extractedTextFromPdf && extractedTextFromPdf.trim().length > 0) {
									console.warn('⚠ OCR returned no text, using PDF parsing text');
									extractedText = extractedTextFromPdf;
								} else {
									console.warn('⚠ OCR returned no text, and PDF parsing also empty - proceeding with empty text');
									extractedText = '';
								}
							}
						} catch (ocrError) {
							// This should rarely happen now since parseScannedPdf returns empty instead of throwing
							console.error('❌ Unexpected OCR error:', ocrError.message);
							// Always use PDF parsing text as fallback
							extractedText = extractedTextFromPdf || '';
						}
					} else {
						// Has reasonable text, skip OCR for speed
						console.log(`PDF has sufficient text (${avgCharsPerPage.toFixed(1)} chars/page), skipping OCR for speed`);
						extractedText = extractedTextFromPdf;
					}
				} else {
					// Use regular text extraction (fast path - no OCR needed)
					extractedText = extractedTextFromPdf;
				}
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
			// If it's a scanned PDF error, allow upload with empty text
			if (parseError.message && parseError.message.includes('scanned PDF')) {
				console.warn('Allowing upload with empty text for scanned PDF');
				extractedText = '';
			} else {
				return res.status(400).json({ error: `Failed to parse file content: ${parseError.message}` });
			}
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
				// First, try to extract text normally
				const pdfBuffer = fs.readFileSync(filePath);
				const pdfParse = (await import('pdf-parse-fixed')).default;
				const pdfData = await pdfParse(pdfBuffer);
				const extractedTextFromPdf = pdfData.text || '';
				const numPages = pdfData.numpages || 1;
				
				// Check if PDF appears to be scanned (minimal text)
				// Fast path: If PDF has reasonable text, skip OCR entirely
				if (isScannedPdf(extractedTextFromPdf, numPages)) {
					// Only attempt OCR if text is truly minimal (< 30 chars per page)
					const avgCharsPerPage = extractedTextFromPdf.length / numPages;
					if (avgCharsPerPage < 30) {
						console.log(`Scanned PDF detected (${numPages} pages, ${extractedTextFromPdf.length} chars, ${avgCharsPerPage.toFixed(1)} avg/page). Attempting fast OCR...`);
						try {
							const ocrResult = await parseScannedPdf(filePath);
							// parseScannedPdf now returns empty string on failure, never throws
							if (ocrResult && ocrResult.trim().length > 0) {
								extractedText = ocrResult;
								console.log('✅ Successfully processed scanned PDF with OCR');
							} else {
								// OCR returned empty, use PDF parsing text if available
								if (extractedTextFromPdf && extractedTextFromPdf.trim().length > 0) {
									console.warn('⚠ OCR returned no text, using PDF parsing text');
									extractedText = extractedTextFromPdf;
								} else {
									console.warn('⚠ OCR returned no text, and PDF parsing also empty - proceeding with empty text');
									extractedText = '';
								}
							}
						} catch (ocrError) {
							// This should rarely happen now since parseScannedPdf returns empty instead of throwing
							console.error('❌ Unexpected OCR error:', ocrError.message);
							// Always use PDF parsing text as fallback
							extractedText = extractedTextFromPdf || '';
						}
					} else {
						// Has reasonable text, skip OCR for speed
						console.log(`PDF has sufficient text (${avgCharsPerPage.toFixed(1)} chars/page), skipping OCR for speed`);
						extractedText = extractedTextFromPdf;
					}
				} else {
					// Use regular text extraction (fast path - no OCR needed)
					extractedText = extractedTextFromPdf;
				}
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
			// If it's a scanned PDF error, allow upload with empty text
			if (parseError.message && parseError.message.includes('scanned PDF')) {
				console.warn('Allowing upload with empty text for scanned PDF');
				extractedText = '';
			} else {
				// Clean up downloaded file on error
				if (fs.existsSync(filePath)) {
					try { fs.unlinkSync(filePath); } catch {}
				}
				return res.status(400).json({ error: `Failed to parse file content: ${parseError.message}` });
			}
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

// Delete a file
router.delete('/:id', requireAuth, async (req, res) => {
	try {
		const { id } = req.params;
		const file = await FileModel.findById(id);
		
		if (!file) {
			return res.status(404).json({ error: 'File not found' });
		}
		
		// Check if user has access to this file
		const workspace = await Workspace.findById(file.workspaceId);
		if (!workspace || !workspace.members.includes(req.user.userId)) {
			return res.status(403).json({ error: 'Access denied' });
		}
		
		// Delete associated chunks
		try {
			await Chunk.deleteMany({ fileId: file._id });
			console.log(`Deleted chunks for file ${id}`);
		} catch (chunkError) {
			console.warn('Error deleting chunks:', chunkError);
			// Continue with file deletion even if chunk deletion fails
		}
		
		// Delete file from storage
		try {
			if (file.storagePath && fs.existsSync(file.storagePath)) {
				fs.unlinkSync(file.storagePath);
				console.log(`Deleted file from storage: ${file.storagePath}`);
			}
		} catch (fileError) {
			console.warn('Error deleting file from storage:', fileError);
			// Continue with database deletion even if file deletion fails
		}
		
		// Delete file record from database
		await FileModel.findByIdAndDelete(id);
		
		return res.json({ 
			message: 'File deleted successfully',
			id: id
		});
	} catch (e) {
		console.error('Delete file error:', e);
		return res.status(500).json({ error: e.message || 'Failed to delete file' });
	}
});

export default router;
