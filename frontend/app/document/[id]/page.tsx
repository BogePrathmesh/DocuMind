"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { API_BASE, apiHeaders } from '@/components/api';

export default function DocumentViewerPage() {
	const router = useRouter();
	const params = useParams();
	const documentId = params.id as string;
	
	const [document, setDocument] = useState<any>(null);
	const [messages, setMessages] = useState<any[]>([]);
	const [question, setQuestion] = useState('');
	const [isAnswering, setIsAnswering] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [zoom, setZoom] = useState(100);
	const [viewMode, setViewMode] = useState('single');
	const [selectedText, setSelectedText] = useState('');
	const [showSummary, setShowSummary] = useState(true);
	const [language, setLanguage] = useState('auto');
	const [model, setModel] = useState('gpt-4o-mini');
	const [stickToFile, setStickToFile] = useState(true);
	const [clearingHistory, setClearingHistory] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const [searchResults, setSearchResults] = useState<any[]>([]);
	const [isDarkMode, setIsDarkMode] = useState(true);
	const [fitMode, setFitMode] = useState('auto');
	const [isDocumentMinimized, setIsDocumentMinimized] = useState(false);
	const [showSearchResults, setShowSearchResults] = useState(false);
	const [chatSearch, setChatSearch] = useState('');
	const [highlightedText, setHighlightedText] = useState('');
	const [isSidebarMinimized, setIsSidebarMinimized] = useState(false);
	const [isDrawingMode, setIsDrawingMode] = useState(false);
	const [drawingColor, setDrawingColor] = useState('#FF0000');
	const [drawingWidth, setDrawingWidth] = useState(3);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [isDrawing, setIsDrawing] = useState(false);
	const [lastPoint, setLastPoint] = useState({ x: 0, y: 0 });
	const [isHighlightMode, setIsHighlightMode] = useState(false);
	const [highlightColor, setHighlightColor] = useState('#FFEB3B'); // Yellow default
	const [highlights, setHighlights] = useState<Array<{id: string, text: string, startIndex: number, endIndex: number, color: string}>>([]);
	const documentContentRef = useRef<HTMLDivElement>(null);
	const lastSelectionRef = useRef<Range | null>(null);
	
	const fileInputRef = useRef<HTMLInputElement>(null);
	const chatEndRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!documentId) return;
		loadDocument();
		loadChatHistory();
	}, [documentId]);

	useEffect(() => {
		chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages]);
	
	// Initialize canvas size when drawing mode is enabled or document changes
	useEffect(() => {
		if (isDrawingMode && canvasRef.current) {
			const updateCanvasSize = () => {
				const canvas = canvasRef.current;
				if (!canvas) return;
				
				const container = canvas.parentElement;
				if (container) {
					const rect = container.getBoundingClientRect();
					canvas.width = rect.width;
					canvas.height = rect.height;
					
					// Set drawing context properties
					const ctx = canvas.getContext('2d');
					if (ctx) {
						ctx.strokeStyle = drawingColor;
						ctx.lineWidth = drawingWidth;
						ctx.lineCap = 'round';
						ctx.lineJoin = 'round';
					}
				}
			};
			
			// Update immediately and on window resize
			updateCanvasSize();
			window.addEventListener('resize', updateCanvasSize);
			
			return () => window.removeEventListener('resize', updateCanvasSize);
		}
	}, [isDrawingMode, document, drawingColor, drawingWidth]);

	async function loadDocument() {
		try {
			const res = await fetch(`${API_BASE}/files/${documentId}`, { headers: apiHeaders() });
			if (res.status === 401) {
				router.push('/login');
				return;
			}
		const data = await res.json();
		setDocument(data);
		
		// Load saved highlights for this document
		loadHighlights();
		
		// If text is still being extracted, poll for updates
		if (!data.extractedText || data.extractedText.trim().length === 0) {
				// Poll for text extraction completion (max 2 minutes)
				let pollCount = 0;
				const maxPolls = 24; // 24 * 5 seconds = 2 minutes
				const pollInterval = setInterval(async () => {
					pollCount++;
					try {
						const pollRes = await fetch(`${API_BASE}/files/${documentId}`, { headers: apiHeaders() });
						if (pollRes.ok) {
							const pollData = await pollRes.json();
							if (pollData.extractedText && pollData.extractedText.trim().length > 0) {
								setDocument(pollData);
								loadHighlights();
								clearInterval(pollInterval);
							} else if (pollCount >= maxPolls) {
								clearInterval(pollInterval);
								// Text extraction might have failed, but file is still uploaded
							}
						}
					} catch (pollError) {
						console.error('Polling error:', pollError);
						if (pollCount >= maxPolls) {
							clearInterval(pollInterval);
						}
					}
				}, 5000); // Poll every 5 seconds
				
				// Cleanup on unmount
				return () => clearInterval(pollInterval);
			}
			
			// Simulate PDF pages
			setTotalPages(3);
		} catch (error) {
			console.error('Error loading document:', error);
		}
	}

	async function loadChatHistory() {
		try {
			const res = await fetch(`${API_BASE}/history/chat/${documentId}`, { headers: apiHeaders() });
			if (res.ok) {
				const data = await res.json();
				setMessages(data.messages || []);
			}
		} catch (error) {
			console.error('Error loading chat history:', error);
		}
	}

	async function askQuestion() {
		if (!question.trim() || isAnswering) return;
		
		const userMessage = question;
		setQuestion('');
		setMessages(prev => [...prev, { role: 'user', content: userMessage, timestamp: new Date().toISOString() }]);
		setIsAnswering(true);

		try {
			const payload = {
				question: userMessage,
				selectedFileIds: stickToFile ? [documentId] : [],
				workspaceId: null, // Will be auto-detected
				language: language
			};

			const res = await fetch(`${API_BASE}/chat/ask`, {
				method: 'POST',
				headers: apiHeaders(),
				body: JSON.stringify(payload)
			});

			if (res.status === 401) {
				router.push('/login');
				return;
			}

			const data = await res.json();
			if (!res.ok) throw new Error(data.error || 'Request failed');

			setMessages(prev => [...prev, { 
				role: 'assistant', 
				content: data.answer, 
				timestamp: new Date().toISOString(),
				citations: data.citations || []
			}]);
		} catch (error: any) {
			setMessages(prev => [...prev, { 
				role: 'assistant', 
				content: `Error: ${error.message}`, 
				timestamp: new Date().toISOString()
			}]);
		} finally {
			setIsAnswering(false);
		}
	}

	async function generateSummary() {
		if (isAnswering) return;
		setIsAnswering(true);

		try {
			const res = await fetch(`${API_BASE}/summary/document`, {
				method: 'POST',
				headers: apiHeaders(),
				body: JSON.stringify({ documentId, language })
			});

			if (res.ok) {
				const data = await res.json();
				setMessages(prev => [{
					role: 'assistant',
					content: data.summary,
					timestamp: new Date().toISOString(),
					isSummary: true
				}, ...prev]);
			}
		} catch (error) {
			console.error('Error generating summary:', error);
		} finally {
			setIsAnswering(false);
		}
	}

	async function clearChatHistory() {
		if (clearingHistory) return;
		
		setClearingHistory(true);
		
		try {
			const res = await fetch(`${API_BASE}/history/chats`, {
				method: 'DELETE',
				headers: apiHeaders()
			});
			
			if (res.ok) {
				setMessages([]);
			}
		} catch (error) {
			console.error('Error clearing chat history:', error);
		} finally {
			setClearingHistory(false);
		}
	}

	async function searchInDocument(query: string) {
		if (!query.trim() || !document) return;
		
		setSearchQuery(query);
		setHighlightedText(query);
		setShowSearchResults(true);
		
		try {
			// Simple text search in the document content
			const text = document.extractedText || '';
			const results = [];
			const lines = text.split('\n');
			
			lines.forEach((line, index) => {
				if (line.toLowerCase().includes(query.toLowerCase())) {
					results.push({
						line: index + 1,
						text: line.trim(),
						context: lines.slice(Math.max(0, index - 1), index + 2).join(' ')
					});
				}
			});
			
			setSearchResults(results);
		} catch (error) {
			console.error('Error searching document:', error);
		}
	}

	function clearSearch() {
		setSearchQuery('');
		setHighlightedText('');
		setSearchResults([]);
		setShowSearchResults(false);
	}

	function toggleTheme() {
		const newMode = !isDarkMode;
		setIsDarkMode(newMode);
		
		// Apply theme to document element - only in browser
		if (typeof window !== 'undefined' && window.document && window.document.documentElement) {
			const doc = window.document;
			if (newMode) {
				doc.documentElement.classList.add('dark');
				doc.documentElement.classList.remove('light');
				if (doc.body) {
					doc.body.classList.add('dark');
					doc.body.classList.remove('bg-white');
					doc.body.classList.add('bg-black');
				}
			} else {
				doc.documentElement.classList.remove('dark');
				doc.documentElement.classList.add('light');
				if (doc.body) {
					doc.body.classList.remove('dark');
					doc.body.classList.remove('bg-black');
					doc.body.classList.add('bg-white');
				}
			}
		}
		
		// Save preference to localStorage
		if (typeof window !== 'undefined' && window.localStorage) {
			localStorage.setItem('documind_theme', newMode ? 'dark' : 'light');
		}
	}
	
	// Initialize theme on mount - only in browser
	useEffect(() => {
		if (typeof window === 'undefined' || !window.document || !window.document.documentElement) {
			return;
		}
		
		const savedTheme = localStorage.getItem('documind_theme');
		const doc = window.document;
		
		if (savedTheme === 'light') {
			setIsDarkMode(false);
			if (doc.documentElement) {
				doc.documentElement.classList.remove('dark');
				doc.documentElement.classList.add('light');
			}
			if (doc.body) {
				doc.body.classList.remove('bg-black');
				doc.body.classList.add('bg-white');
			}
		} else {
			setIsDarkMode(true);
			if (doc.documentElement) {
				doc.documentElement.classList.add('dark');
				doc.documentElement.classList.remove('light');
			}
			if (doc.body) {
				doc.body.classList.add('bg-black');
				doc.body.classList.remove('bg-white');
			}
		}
	}, []);
	
	function toggleDrawingMode() {
		setIsDrawingMode(!isDrawingMode);
	}
	
	function handleCanvasMouseDown(e: React.MouseEvent<HTMLCanvasElement>) {
		if (!isDrawingMode || !canvasRef.current) return;
		
		const canvas = canvasRef.current;
		const rect = canvas.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;
		
		setIsDrawing(true);
		setLastPoint({ x, y });
		
		const ctx = canvas.getContext('2d');
		if (ctx) {
			ctx.beginPath();
			ctx.moveTo(x, y);
		}
	}
	
	function handleCanvasMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
		if (!isDrawingMode || !isDrawing || !canvasRef.current) return;
		
		const canvas = canvasRef.current;
		const rect = canvas.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;
		
		const ctx = canvas.getContext('2d');
		if (ctx) {
			ctx.strokeStyle = drawingColor;
			ctx.lineWidth = drawingWidth;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			ctx.lineTo(x, y);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(x, y);
			setLastPoint({ x, y });
		}
	}
	
	function handleCanvasMouseUp() {
		setIsDrawing(false);
	}
	
	function clearDrawing() {
		if (canvasRef.current) {
			const ctx = canvasRef.current.getContext('2d');
			if (ctx) {
				ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
			}
		}
	}
	
	function toggleHighlightMode() {
		setIsHighlightMode(!isHighlightMode);
		if (isDrawingMode) {
			setIsDrawingMode(false);
		}
	}
	
	function saveHighlights(highlightsToSave: Array<{id: string, text: string, startIndex: number, endIndex: number, color: string}>) {
		if (typeof window === 'undefined' || !documentId) return;
		try {
			localStorage.setItem(`documind_highlights_${documentId}`, JSON.stringify(highlightsToSave));
		} catch (error) {
			console.error('Error saving highlights:', error);
		}
	}
	
	function loadHighlights() {
		if (typeof window === 'undefined' || !documentId) return;
		try {
			const saved = localStorage.getItem(`documind_highlights_${documentId}`);
			if (saved) {
				const parsed = JSON.parse(saved);
				setHighlights(parsed);
			}
		} catch (error) {
			console.error('Error loading highlights:', error);
		}
	}
	
	function handleTextSelection(color?: string) {
		if (!isHighlightMode || !document || !document.extractedText) return;
		
		const selection = window.getSelection();
		if (!selection || selection.rangeCount === 0) return;
		
		const selectedText = selection.toString().trim();
		if (!selectedText || selectedText.length < 2) return;
		
		// Use provided color or current highlightColor
		const colorToUse = color || highlightColor;
		
		// Get the plain text content (without HTML) to find indices
		const textContent = document.extractedText;
		
		// Find all occurrences of the selected text in the document
		// We'll use the first occurrence that matches the context
		const selectedPlain = selectedText.replace(/\s+/g, ' ').trim();
		const searchIndex = textContent.indexOf(selectedPlain);
		
		if (searchIndex === -1) {
			// If exact match not found, try to find position from the DOM
			// Get text before selection in the content div
			const range = selection.getRangeAt(0);
			const contentDiv = documentContentRef.current;
			if (!contentDiv) return;
			
			// Create a temporary range to measure text before selection
			const tempRange = document.createRange();
			tempRange.selectNodeContents(contentDiv);
			tempRange.setEnd(range.startContainer, range.startOffset);
			
			// Get plain text without HTML tags
			const textBefore = tempRange.toString();
			const startIndex = textBefore.length;
			const endIndex = startIndex + selectedPlain.length;
			
			// Create highlight
			const highlightId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
			const newHighlight = {
				id: highlightId,
				text: selectedPlain,
				startIndex,
				endIndex,
				color: colorToUse
			};
			
			const updatedHighlights = [...highlights, newHighlight];
			setHighlights(updatedHighlights);
			saveHighlights(updatedHighlights);
		} else {
			// Use the found index
			const startIndex = searchIndex;
			const endIndex = startIndex + selectedPlain.length;
			
			// Check if this range is already highlighted
			const isOverlapping = highlights.some(h => 
				(startIndex >= h.startIndex && startIndex < h.endIndex) ||
				(endIndex > h.startIndex && endIndex <= h.endIndex) ||
				(startIndex <= h.startIndex && endIndex >= h.endIndex)
			);
			
			if (isOverlapping) {
				// Text is already highlighted, just update the color
				const updatedHighlights = highlights.map(h => {
					if ((startIndex >= h.startIndex && startIndex < h.endIndex) ||
						(endIndex > h.startIndex && endIndex <= h.endIndex) ||
						(startIndex <= h.startIndex && endIndex >= h.endIndex)) {
						return { ...h, color: colorToUse };
					}
					return h;
				});
				setHighlights(updatedHighlights);
				saveHighlights(updatedHighlights);
				selection.removeAllRanges();
				return;
			}
			
			// Create highlight
			const highlightId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
			const newHighlight = {
				id: highlightId,
				text: selectedPlain,
				startIndex,
				endIndex,
				color: colorToUse
			};
			
			const updatedHighlights = [...highlights, newHighlight];
			setHighlights(updatedHighlights);
			saveHighlights(updatedHighlights);
		}
		
		// Clear selection
		selection.removeAllRanges();
	}
	
	function handleColorSelection(color: string) {
		// Set the highlight color
		setHighlightColor(color);
		
		// Try to get current selection first
		const selection = window.getSelection();
		if (selection && selection.rangeCount > 0) {
			const selectedText = selection.toString().trim();
			if (selectedText && selectedText.length >= 2) {
				// Save the selection range before processing
				lastSelectionRef.current = selection.getRangeAt(0).cloneRange();
				handleTextSelection(color);
				return;
			}
		}
		
		// If no current selection, try to use the last saved selection
		if (lastSelectionRef.current) {
			// Restore the selection
			const newSelection = window.getSelection();
			if (newSelection) {
				newSelection.removeAllRanges();
				newSelection.addRange(lastSelectionRef.current.cloneRange());
				
				// Now check if we have valid text
				const selectedText = newSelection.toString().trim();
				if (selectedText && selectedText.length >= 2) {
					handleTextSelection(color);
				}
			}
		}
	}
	
	function removeHighlight(highlightId: string) {
		const updatedHighlights = highlights.filter(h => h.id !== highlightId);
		setHighlights(updatedHighlights);
		saveHighlights(updatedHighlights);
	}
	
	function clearAllHighlights() {
		if (confirm('Are you sure you want to clear all highlights?')) {
			setHighlights([]);
			saveHighlights([]);
		}
	}
	
	// Apply highlights to text
	function applyHighlightsToText(text: string): string {
		if (!text || highlights.length === 0) return text;
		
		// Sort highlights by start index (descending) to avoid index shifting issues when inserting HTML
		const sortedHighlights = [...highlights].sort((a, b) => b.startIndex - a.startIndex);
		
		let highlightedText = text;
		sortedHighlights.forEach(highlight => {
			// Validate indices
			if (highlight.startIndex >= 0 && highlight.endIndex <= text.length && highlight.startIndex < highlight.endIndex) {
				const before = highlightedText.substring(0, highlight.startIndex);
				const highlighted = highlightedText.substring(highlight.startIndex, highlight.endIndex);
				const after = highlightedText.substring(highlight.endIndex);
				
				// Only add highlight if text matches (to avoid highlighting wrong parts after HTML insertion)
				if (highlighted.trim().length > 0) {
					highlightedText = `${before}<mark style="background-color: ${highlight.color}; padding: 2px 0; cursor: pointer; border-radius: 2px;" data-highlight-id="${highlight.id}" title="Click to remove highlight">${highlighted}</mark>${after}`;
				}
			}
		});
		
		return highlightedText;
	}

	function handleFitMode(mode: string) {
		setFitMode(mode);
		// Apply fit mode logic
		switch (mode) {
			case 'width':
				setZoom(100);
				break;
			case 'height':
				setZoom(100);
				break;
			case 'auto':
				setZoom(100);
				break;
		}
	}

	function toggleDocumentView() {
		setIsDocumentMinimized(!isDocumentMinimized);
	}

	function toggleSidebar() {
		setIsSidebarMinimized(!isSidebarMinimized);
	}

	function highlightText(text: string, highlight: string) {
		if (!highlight.trim()) return text;
		
		const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
		return text.replace(regex, '<mark class="bg-yellow-300 text-black px-1 rounded">$1</mark>');
	}

	if (!document) {
		return (
			<div className="min-h-screen bg-background dark:bg-background-dark flex items-center justify-center transition-colors duration-300">
				<div className="text-accent dark:text-accent-dark">Loading document...</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-background dark:bg-background-dark flex transition-colors duration-300">
			{/* Sidebar Toggle Button (when minimized) */}
			{isSidebarMinimized && (
				<button 
					onClick={toggleSidebar}
					className="fixed left-4 top-4 z-50 p-2 bg-card dark:bg-card-dark hover:bg-beige-100 dark:hover:bg-gray-700 rounded-lg text-muted dark:text-muted-dark hover:text-accent dark:hover:text-accent-dark border border-beige-200 dark:border-gray-600"
					title="Show Sidebar"
				>
					<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
					</svg>
				</button>
			)}

			{/* Left Sidebar - File Management */}
			<div className={`${isSidebarMinimized ? 'w-0' : 'w-80'} bg-card dark:bg-card-dark border-r border-beige-200 dark:border-gray-700 flex flex-col transition-all duration-300 overflow-hidden`}>
				{/* Header */}
				<div className="p-4 border-b border-beige-200 dark:border-gray-700">
					<div className="flex items-center gap-3 mb-4">
						<button className="p-2 hover:bg-beige-100 dark:hover:bg-gray-800 rounded-lg">
							<svg className="w-5 h-5 text-muted dark:text-muted-dark" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
							</svg>
						</button>
						{/* Close Sidebar Button */}
						<button 
							onClick={toggleSidebar}
							className="p-2 hover:bg-beige-100 dark:hover:bg-gray-800 rounded-lg text-muted dark:text-muted-dark hover:text-accent dark:hover:text-accent-dark"
							title="Close Sidebar"
						>
							<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
						<div className="flex-1 relative">
							<input 
								className="w-full px-3 py-2 bg-card dark:bg-card-dark border border-beige-200 dark:border-gray-600 rounded-lg text-accent dark:text-accent-dark placeholder-gray-400 dark:placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" 
								placeholder="Search file name..." 
								value={chatSearch}
								onChange={e => setChatSearch(e.target.value)}
							/>
							{chatSearch && (
								<button 
									onClick={() => setChatSearch('')}
									className="absolute right-2 top-2 p-1 text-muted dark:text-muted-dark hover:text-accent dark:hover:text-accent-dark"
									title="Clear Search"
								>
									<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
									</svg>
								</button>
							)}
						</div>
					</div>
					
					<div className="flex items-center gap-2">
						<select className="px-3 py-2 bg-card dark:bg-card-dark border border-beige-200 dark:border-gray-600 rounded-lg text-accent dark:text-accent-dark text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
							<option>Created</option>
							<option>Modified</option>
							<option>Name</option>
						</select>
						<button className="px-3 py-2 bg-card dark:bg-card-dark border border-beige-200 dark:border-gray-600 rounded-lg text-accent dark:text-accent-dark text-sm hover:bg-beige-100 dark:hover:bg-gray-700">
							All files →
						</button>
					</div>
				</div>

				{/* File List */}
				<div className="flex-1 overflow-y-auto p-4">
					<div className="space-y-2">
						{/* Current Document */}
						<div className="p-3 bg-blue-600/20 border border-blue-500/30 rounded-lg">
							<div className="flex items-center gap-2 mb-1">
								<svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
								</svg>
								<span className="text-sm text-accent dark:text-accent-dark font-medium truncate">{document.name}</span>
							</div>
							<div className="text-xs text-muted dark:text-muted-dark">
								{new Date(document.createdAt).toLocaleDateString()}
							</div>
						</div>

					</div>
				</div>

			</div>

			{/* Main Document Viewer */}
			<div className={`flex-1 flex flex-col transition-all duration-300 ${isDocumentMinimized ? 'hidden' : 'block'}`}>
				{/* Document Toolbar */}
				<div className="bg-card dark:bg-card-dark border-b border-beige-200 dark:border-gray-700 p-3 transition-colors duration-300">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-4">
							{/* View Mode */}
							<div className="flex items-center gap-1">
								<button 
									onClick={() => setViewMode('single')}
									className={`p-2 rounded ${viewMode === 'single' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
								>
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
									</svg>
								</button>
								<button 
									onClick={() => setViewMode('grid')}
									className={`p-2 rounded ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
								>
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
									</svg>
								</button>
							</div>

							{/* Draw Tool */}
							<button 
								onClick={toggleDrawingMode}
								className={`p-2 rounded ${isDrawingMode ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
								title={isDrawingMode ? "Disable Draw Mode" : "Enable Draw Mode"}
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
								</svg>
							</button>
							{isDrawingMode && (
								<div className="flex items-center gap-2 ml-2 px-2 py-1 bg-gray-700 rounded">
									<input
										type="color"
										value={drawingColor}
										onChange={(e) => setDrawingColor(e.target.value)}
										className="w-6 h-6 cursor-pointer"
										title="Drawing Color"
									/>
									<input
										type="range"
										min="1"
										max="10"
										value={drawingWidth}
										onChange={(e) => setDrawingWidth(Number(e.target.value))}
										className="w-16"
										title="Line Width"
									/>
									<button
										onClick={clearDrawing}
										className="p-1 text-gray-400 hover:text-white"
										title="Clear Drawing"
									>
										<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
										</svg>
									</button>
								</div>
							)}

							{/* Highlight Tool */}
							<button 
								onClick={toggleHighlightMode}
								className={`p-2 rounded ${isHighlightMode ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}
								title={isHighlightMode ? "Disable Highlight Mode" : "Enable Highlight Mode"}
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
								</svg>
							</button>
							{isHighlightMode && (
								<div className="flex items-center gap-2 ml-2 px-2 py-1 bg-gray-700 rounded">
									<div className="flex gap-1">
										{[
											{ color: '#FFEB3B', name: 'Yellow' },
											{ color: '#4CAF50', name: 'Green' },
											{ color: '#2196F3', name: 'Blue' },
											{ color: '#FF9800', name: 'Orange' },
											{ color: '#E91E63', name: 'Pink' }
										].map((colorOption) => (
											<button
												key={colorOption.color}
												onMouseDown={(e) => {
													e.preventDefault();
													handleColorSelection(colorOption.color);
												}}
												className={`w-6 h-6 rounded border-2 ${
													highlightColor === colorOption.color
														? 'border-white scale-110'
														: 'border-gray-500 hover:border-gray-300'
												}`}
												style={{ backgroundColor: colorOption.color }}
												title={colorOption.name}
											/>
										))}
									</div>
									{highlights.length > 0 && (
										<button
											onClick={clearAllHighlights}
											className="p-1 text-gray-400 hover:text-white"
											title="Clear All Highlights"
										>
											<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
											</svg>
										</button>
									)}
									<span className="text-xs text-gray-400 ml-1">
										{highlights.length} highlight{highlights.length !== 1 ? 's' : ''}
									</span>
								</div>
							)}

							{/* Search */}
							<div className="relative">
								<input 
									className="px-3 py-1 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-32"
									placeholder="Search..."
									value={searchQuery}
									onChange={e => setSearchQuery(e.target.value)}
									onKeyDown={e => e.key === 'Enter' && searchInDocument(searchQuery)}
								/>
								{searchQuery ? (
									<button 
										onClick={clearSearch}
										className="absolute right-1 top-1 p-1 text-gray-400 hover:text-white"
										title="Clear Search"
									>
										<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
										</svg>
									</button>
								) : (
									<button 
										onClick={() => searchInDocument(searchQuery)}
										className="absolute right-1 top-1 p-1 text-gray-400 hover:text-white"
										title="Search"
									>
										<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
										</svg>
									</button>
								)}
							</div>
						</div>

						<div className="flex items-center gap-4">
							{/* Zoom Controls */}
							<button 
								onClick={() => setZoom(Math.max(50, zoom - 25))}
								className="p-2 text-gray-400 hover:text-white"
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
								</svg>
							</button>
							
							<select 
								value={zoom}
								onChange={(e) => setZoom(Number(e.target.value))}
								className="px-3 py-1 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value={50}>50%</option>
								<option value={75}>75%</option>
								<option value={100}>100%</option>
								<option value={125}>125%</option>
								<option value={150}>150%</option>
								<option value={200}>200%</option>
							</select>

							<button 
								onClick={() => setZoom(Math.min(200, zoom + 25))}
								className="p-2 text-gray-400 hover:text-white"
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
								</svg>
							</button>

							<select 
								value={fitMode}
								onChange={e => handleFitMode(e.target.value)}
								className="px-3 py-1 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value="auto">Auto Fit</option>
								<option value="width">Fit Width</option>
								<option value="height">Fit Height</option>
							</select>

							{/* Page Navigation */}
							<div className="flex items-center gap-2">
								<button 
									onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
									disabled={currentPage === 1}
									className="p-2 text-gray-400 hover:text-white disabled:opacity-50"
								>
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
									</svg>
								</button>
								
								<span className="text-white text-sm px-2">
									{currentPage} / {totalPages}
								</span>
								
								<button 
									onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
									disabled={currentPage === totalPages}
									className="p-2 text-gray-400 hover:text-white disabled:opacity-50"
								>
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
									</svg>
								</button>
							</div>

							{/* Theme Toggle */}
							<button 
								onClick={toggleTheme}
								className="p-2 text-gray-400 hover:text-white" 
								title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
							>
								{isDarkMode ? (
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
									</svg>
								) : (
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
									</svg>
								)}
							</button>

							{/* Close/Minimize Document */}
							<button 
								onClick={toggleDocumentView}
								className="p-2 text-gray-400 hover:text-white" 
								title={isDocumentMinimized ? "Show Document" : "Hide Document"}
							>
								{isDocumentMinimized ? (
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
									</svg>
								) : (
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
									</svg>
								)}
							</button>

							{/* Close Document Window */}
							<button 
								onClick={() => router.push('/dashboard')}
								className="p-2 text-gray-400 hover:text-red-400" 
								title="Close Document"
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
								</svg>
							</button>
						</div>
					</div>
				</div>

				{/* Search Results Panel */}
				{showSearchResults && searchResults.length > 0 && (
					<div className="bg-gray-800 border-b border-gray-700 p-4">
						<div className="flex items-center justify-between mb-3">
							<h3 className="text-white font-medium">Search Results for "{searchQuery}" ({searchResults.length} found)</h3>
							<div className="flex items-center gap-2">
								<button 
									onClick={clearSearch}
									className="px-2 py-1 bg-gray-700 text-gray-300 hover:text-white rounded text-xs"
									title="Clear Search"
								>
									Clear
								</button>
								<button 
									onClick={() => setShowSearchResults(false)}
									className="text-gray-400 hover:text-white"
									title="Close Results"
								>
									<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
									</svg>
								</button>
							</div>
						</div>
						<div className="max-h-32 overflow-y-auto space-y-2">
							{searchResults.map((result, index) => (
								<div key={index} className="bg-gray-700 rounded p-2 text-sm">
									<div className="text-blue-400 font-medium">Line {result.line}</div>
									<div 
										className="text-white"
										dangerouslySetInnerHTML={{
											__html: highlightText(result.text, searchQuery)
										}}
									/>
								</div>
							))}
						</div>
					</div>
				)}

				{/* Document Content */}
				<div className="flex-1 overflow-auto bg-gray-100 p-8 relative">
					<div 
						className="bg-white shadow-lg mx-auto relative"
						style={{ 
							width: `${zoom}%`, 
							maxWidth: '100%',
							transform: zoom > 100 ? 'scale(1)' : `scale(${zoom / 100})`
						}}
					>
						{/* Document Content */}
						<div className="p-8">
							<div className="prose max-w-none">
								<h1 className="text-2xl font-bold text-gray-900 mb-4">{document.name}</h1>
								<div className="text-sm text-gray-600 mb-6">
									Uploaded: {new Date(document.createdAt).toLocaleDateString()} | 
									Size: {(document.sizeBytes / 1024).toFixed(1)} KB | 
									Type: {document.mimeType}
								</div>
								
								{/* Document Text Content */}
								<div 
									ref={documentContentRef}
									className="text-gray-800 leading-relaxed whitespace-pre-wrap"
									onMouseUp={(e) => {
										const selection = window.getSelection();
										if (selection && selection.rangeCount > 0) {
											const selectedText = selection.toString().trim();
											if (selectedText && selectedText.length >= 2) {
												// Save the selection range for potential color button clicks
												lastSelectionRef.current = selection.getRangeAt(0).cloneRange();
											}
											
											if (isHighlightMode) {
												handleTextSelection();
											} else {
												setSelectedText(selectedText);
											}
										}
									}}
									onClick={(e) => {
										// Handle click on highlight to remove it
										const target = e.target as HTMLElement;
										if (target.tagName === 'MARK' && target.dataset.highlightId) {
											e.preventDefault();
											removeHighlight(target.dataset.highlightId);
										}
									}}
									dangerouslySetInnerHTML={{
										__html: document.extractedText 
											? applyHighlightsToText(highlightText(document.extractedText, highlightedText))
											: `<div class="text-center py-12">
												<svg class="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
												</svg>
												<h3 class="text-lg font-semibold text-gray-700 mb-2">Document Content</h3>
												<p class="text-gray-500">Text extraction in progress...</p>
												<p class="text-sm text-gray-400 mt-4">
													${selectedText ? `Selected: "${selectedText}"` : 'Click and drag to select text for questions'}
												</p>
											</div>`
									}}
								/>
								
								{/* Text Selection Indicator */}
								{selectedText && (
									<div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
										<p className="text-sm text-blue-800">
											<strong>Selected text:</strong> "{selectedText}"
										</p>
										<p className="text-xs text-blue-600 mt-1">
											You can ask questions about this selected text
										</p>
									</div>
								)}
							</div>
						</div>
						
						{/* Drawing Canvas Overlay */}
						{isDrawingMode && (
							<canvas
								ref={canvasRef}
								onMouseDown={handleCanvasMouseDown}
								onMouseMove={handleCanvasMouseMove}
								onMouseUp={handleCanvasMouseUp}
								onMouseLeave={handleCanvasMouseUp}
								className="absolute top-0 left-0 w-full h-full cursor-crosshair pointer-events-auto"
								style={{
									width: '100%',
									height: '100%',
									zIndex: 10
								}}
							/>
						)}
					</div>
				</div>
			</div>

			{/* Document Minimized Message */}
			{isDocumentMinimized && (
				<div className="flex-1 bg-gray-800 flex items-center justify-center">
					<div className="text-center">
						<svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
						</svg>
						<h3 className="text-lg font-semibold text-white mb-2">Document Hidden</h3>
						<p className="text-gray-400 mb-4">The document viewer has been minimized</p>
						<button 
							onClick={toggleDocumentView}
							className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
						>
							Show Document
						</button>
					</div>
				</div>
			)}

			{/* Right Sidebar - Chat Interface */}
			<div className={`${isDocumentMinimized ? 'flex-1' : 'w-96'} bg-gray-900 border-l border-gray-700 flex flex-col transition-all duration-300`}>
				{/* Chat Header */}
				<div className="p-4 border-b border-beige-200 dark:border-gray-700">
					<div className="flex items-center justify-between mb-4">
						<div className="flex items-center gap-2">
							<button className="p-2 text-gray-400 hover:text-white">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
								</svg>
							</button>
							<button className="p-2 text-gray-400 hover:text-white">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
								</svg>
							</button>
							<button className="p-2 text-gray-400 hover:text-white">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
								</svg>
							</button>
							<button className="p-2 text-gray-400 hover:text-white">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
								</svg>
							</button>
							<button className="p-2 text-gray-400 hover:text-white">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
								</svg>
							</button>
						</div>
					</div>
				</div>

				{/* Chat Messages */}
				<div className="flex-1 overflow-y-auto p-4 space-y-4">
					{/* Auto Summary */}
					{showSummary && (
						<div className="bg-blue-600/20 border border-blue-500/30 rounded-lg p-3">
							<div className="flex items-center gap-2 mb-2">
								<span className="text-xs text-blue-400 font-medium">DocuMind</span>
							</div>
							<p className="text-sm text-white">
								This document appears to be a certificate or official document. It contains structured information that can be analyzed and queried. You can ask questions about its content, extract specific information, or get a detailed summary.
							</p>
						</div>
					)}

					{/* Chat Messages */}
					{messages.map((message, index) => (
						<div key={index} className={`${message.role === 'user' ? 'ml-8' : 'mr-8'}`}>
							{message.role === 'user' ? (
								<div className="bg-blue-600 rounded-lg p-3">
									<p className="text-white text-sm">{message.content}</p>
									<p className="text-blue-200 text-xs mt-1">
										{new Date(message.timestamp).toLocaleString()}
									</p>
								</div>
							) : (
								<div className="bg-gray-800 rounded-lg p-3">
									<div className="flex items-center gap-2 mb-2">
										<span className="text-xs text-gray-400 font-medium">DocuMind</span>
									</div>
									<p className="text-white text-sm">{message.content}</p>
									{message.citations && message.citations.length > 0 && (
										<div className="mt-2 text-xs text-gray-400">
											Sources: {message.citations.map((c: any, i: number) => `[${i + 1}]`).join(' ')}
										</div>
									)}
								</div>
							)}
						</div>
					))}

					{/* Typing Indicator */}
					{isAnswering && (
						<div className="mr-8">
							<div className="bg-gray-800 rounded-lg p-3">
								<div className="flex items-center gap-2">
									<div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
									<div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
									<div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
								</div>
							</div>
						</div>
					)}

					<div ref={chatEndRef} />
				</div>

				{/* Chat Input */}
				<div className="p-4 border-t border-gray-700">
					<div className="space-y-3">
						<button 
							onClick={generateSummary}
							className="w-full py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
						>
							+ New chat
						</button>
						
						{messages.length > 0 && (
							<button 
								onClick={clearChatHistory}
								disabled={clearingHistory}
								className="w-full py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
							>
								{clearingHistory ? (
									<div className="flex items-center justify-center gap-2">
										<svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
										</svg>
										Clearing...
									</div>
								) : (
									<div className="flex items-center justify-center gap-2">
										<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
										</svg>
										Clear Chat
									</div>
								)}
							</button>
						)}

						<div className="flex items-center gap-2">
							<button className="p-2 text-gray-400 hover:text-white" title="AI Settings">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
								</svg>
							</button>
							<button className="p-2 text-gray-400 hover:text-white" title="Advanced Options">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
								</svg>
							</button>
							<button 
								onClick={askQuestion}
								disabled={!question.trim() || isAnswering}
								className="p-2 text-gray-400 hover:text-white disabled:opacity-50"
								title="Send Message"
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
								</svg>
							</button>
						</div>

						<div className="flex items-center gap-2">
							<select 
								value={model}
								onChange={(e) => setModel(e.target.value)}
								className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value="gpt-4o-mini">gpt-4o-mini</option>
								<option value="gpt-4o">gpt-4o</option>
								<option value="gemini-2.0-flash-exp">gemini-2.0-flash-exp</option>
								<option value="gemini-1.5-flash">gemini-1.5-flash</option>
							</select>
							<select 
								value={language}
								onChange={(e) => setLanguage(e.target.value)}
								className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value="auto">Auto Detect</option>
								<option value="english">English</option>
								<option value="hindi">Hindi (हिंदी)</option>
								<option value="marathi">Marathi (मराठी)</option>
							</select>
						</div>

						<div className="flex items-center gap-2">
							<label className="flex items-center gap-2 text-sm text-gray-300">
								<input 
									type="checkbox" 
									checked={stickToFile}
									onChange={(e) => setStickToFile(e.target.checked)}
									className="rounded border-gray-600 bg-gray-800 text-blue-600 focus:ring-blue-500"
								/>
								Stick to file
							</label>
							<button className="p-1 text-gray-400 hover:text-white">
								<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
								</svg>
							</button>
						</div>

						<div className="flex gap-2">
							<input 
								className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" 
								placeholder={stickToFile ? `Ask about "${document?.name}"...` : "Ask anything..."} 
								value={question}
								onChange={(e) => setQuestion(e.target.value)}
								onKeyDown={(e) => e.key === 'Enter' && askQuestion()}
							/>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}



