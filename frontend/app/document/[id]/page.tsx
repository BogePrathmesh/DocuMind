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

	async function loadDocument() {
		try {
			const res = await fetch(`${API_BASE}/files/${documentId}`, { headers: apiHeaders() });
			if (res.status === 401) {
				router.push('/login');
				return;
			}
			const data = await res.json();
			setDocument(data);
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
		setIsDarkMode(!isDarkMode);
		// Apply theme to document
		document.documentElement.classList.toggle('dark', !isDarkMode);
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
			<div className="min-h-screen bg-black flex items-center justify-center">
				<div className="text-white">Loading document...</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-black flex">
			{/* Sidebar Toggle Button (when minimized) */}
			{isSidebarMinimized && (
				<button 
					onClick={toggleSidebar}
					className="fixed left-4 top-4 z-50 p-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white border border-gray-600"
					title="Show Sidebar"
				>
					<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
					</svg>
				</button>
			)}

			{/* Left Sidebar - File Management */}
			<div className={`${isSidebarMinimized ? 'w-0' : 'w-80'} bg-gray-900 border-r border-gray-700 flex flex-col transition-all duration-300 overflow-hidden`}>
				{/* Header */}
				<div className="p-4 border-b border-gray-700">
					<div className="flex items-center gap-3 mb-4">
						<button className="p-2 hover:bg-gray-800 rounded-lg">
							<svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
							</svg>
						</button>
						{/* Close Sidebar Button */}
						<button 
							onClick={toggleSidebar}
							className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white"
							title="Close Sidebar"
						>
							<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
						<div className="flex-1 relative">
							<input 
								className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" 
								placeholder="Search file name..." 
								value={chatSearch}
								onChange={e => setChatSearch(e.target.value)}
							/>
							{chatSearch && (
								<button 
									onClick={() => setChatSearch('')}
									className="absolute right-2 top-2 p-1 text-gray-400 hover:text-white"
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
						<select className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
							<option>Created</option>
							<option>Modified</option>
							<option>Name</option>
						</select>
						<button className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm hover:bg-gray-700">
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
								<span className="text-sm text-white font-medium truncate">{document.name}</span>
							</div>
							<div className="text-xs text-gray-300">
								{new Date(document.createdAt).toLocaleDateString()}
							</div>
						</div>

						{/* Other Files */}
						<div className="p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer">
							<div className="flex items-center gap-2 mb-1">
								<svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
								</svg>
								<span className="text-sm text-gray-300 truncate">Sample Document.pdf</span>
							</div>
							<div className="text-xs text-gray-500">
								2025-10-20
							</div>
						</div>
					</div>
				</div>

				{/* Bottom */}
				<div className="p-4 border-t border-gray-700">
					<button 
						onClick={() => router.push('/login')}
						className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
					>
						Sign in to save the chat about your uploads
					</button>
				</div>
			</div>

			{/* Main Document Viewer */}
			<div className={`flex-1 flex flex-col transition-all duration-300 ${isDocumentMinimized ? 'hidden' : 'block'}`}>
				{/* Document Toolbar */}
				<div className="bg-gray-800 border-b border-gray-700 p-3">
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

							{/* Text Selection */}
							<button className="p-2 text-gray-400 hover:text-white" title="Text Selection Tool">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
								</svg>
							</button>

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
				<div className="flex-1 overflow-auto bg-gray-100 p-8">
					<div 
						className="bg-white shadow-lg mx-auto"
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
									className="text-gray-800 leading-relaxed whitespace-pre-wrap"
									onMouseUp={(e) => {
										const selection = window.getSelection();
										if (selection && selection.toString().trim()) {
											setSelectedText(selection.toString().trim());
										}
									}}
									dangerouslySetInnerHTML={{
										__html: document.extractedText 
											? highlightText(document.extractedText, highlightedText)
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
				<div className="p-4 border-b border-gray-700">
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



