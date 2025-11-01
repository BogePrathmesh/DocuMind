"use client";
import { useEffect, useState, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { API_BASE, apiHeaders } from '@/components/api';

function safeGetWorkspaces(): any[] | null {
	if (typeof window === 'undefined') return null;
	const raw = localStorage.getItem('documind_workspaces');
	if (!raw || raw === 'undefined' || raw === 'null') return [];
	try { return JSON.parse(raw); } catch { return []; }
}

function useWorkspaceId(): string | null {
	if (typeof window === 'undefined') return null;
	const arr = safeGetWorkspaces();
	return arr?.[0]?.id || null;
}

function CollectionContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const wsId = useWorkspaceId();
	const token = typeof window !== 'undefined' ? localStorage.getItem('documind_token') : null;
	
	// Get file IDs from URL query parameter
	const fileIdsParam = searchParams.get('files') || '';
	const fileIds = fileIdsParam.split(',').filter(id => id.trim().length > 0);
	
	const [files, setFiles] = useState<any[]>([]);
	const [messages, setMessages] = useState<any[]>([]);
	const [question, setQuestion] = useState('');
	const [isAnswering, setIsAnswering] = useState(false);
	const [language, setLanguage] = useState('auto');
	const [model, setModel] = useState('gpt-4o-mini');
	const [chatId, setChatId] = useState<string | null>(null);
	const [loadingFiles, setLoadingFiles] = useState(true);
	
	const chatEndRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!token) {
			router.push('/login');
			return;
		}
		if (fileIds.length === 0) {
			router.push('/dashboard');
			return;
		}
		loadFiles();
	}, [token, router, fileIdsParam]);

	useEffect(() => {
		chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages]);

	async function loadFiles() {
		if (!wsId || fileIds.length === 0) return;
		
		setLoadingFiles(true);
		try {
			const loadedFiles = await Promise.all(
				fileIds.map(async (id) => {
					const res = await fetch(`${API_BASE}/files/${id}`, { headers: apiHeaders() });
					if (res.ok) {
						return await res.json();
					}
					return null;
				})
			);
			
			const validFiles = loadedFiles.filter(f => f !== null);
			setFiles(validFiles);
		} catch (error) {
			console.error('Failed to load files:', error);
		} finally {
			setLoadingFiles(false);
		}
	}

	function handleUnauthorized() {
		localStorage.removeItem('documind_token');
		localStorage.removeItem('documind_workspaces');
		router.push('/login');
	}

	async function askQuestion() {
		if (!question.trim() || isAnswering || !wsId) return;
		
		const userQuestion = question.trim();
		setQuestion('');
		setIsAnswering(true);
		
		// Add user message to UI
		const userMessage = { role: 'user', content: userQuestion };
		setMessages(prev => [...prev, userMessage]);
		
		try {
			const res = await fetch(`${API_BASE}/chat/ask`, {
				method: 'POST',
				headers: {
					...apiHeaders(),
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					workspaceId: wsId,
					chatId: chatId,
					question: userQuestion,
					selectedFileIds: fileIds,
					language: language === 'auto' ? 'auto' : language
				})
			});
			
			if (res.status === 401) {
				handleUnauthorized();
				return;
			}
			
			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error || 'Failed to get answer');
			}
			
			// Update chat ID if it was created
			if (data.chatId) {
				setChatId(data.chatId);
			}
			
			// Add assistant message
			const assistantMessage = {
				role: 'assistant',
				content: data.answer,
				citations: data.citations || []
			};
			setMessages(prev => [...prev, assistantMessage]);
			
		} catch (error: any) {
			const errorMessage = {
				role: 'assistant',
				content: `Error: ${error.message}`,
				isError: true
			};
			setMessages(prev => [...prev, errorMessage]);
		} finally {
			setIsAnswering(false);
		}
	}

	if (loadingFiles) {
		return (
			<div className="min-h-screen bg-black flex items-center justify-center">
				<div className="text-center">
					<div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
					<p className="text-gray-400">Loading collection...</p>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-black flex flex-col">
			{/* Header */}
			<div className="p-4 border-b border-gray-700 flex items-center justify-between">
				<div className="flex items-center gap-4">
					<button
						onClick={() => router.push('/dashboard')}
						className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
					>
						<svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
						</svg>
					</button>
					<h1 className="text-xl font-bold text-white">Collection Chat</h1>
					<span className="px-3 py-1 bg-blue-600 text-white text-sm rounded-full">
						{files.length} file{files.length !== 1 ? 's' : ''}
					</span>
				</div>
				
				<div className="flex items-center gap-4">
					<select
						value={language}
						onChange={(e) => setLanguage(e.target.value)}
						className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
					>
						<option value="auto">Auto Detect</option>
						<option value="english">English</option>
						<option value="hindi">Hindi</option>
						<option value="marathi">Marathi</option>
					</select>
					
					<select
						value={model}
						onChange={(e) => setModel(e.target.value)}
						className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
					>
						<option value="gpt-4o-mini">GPT-4o Mini</option>
						<option value="gpt-4o">GPT-4o</option>
					</select>
				</div>
			</div>

			<div className="flex-1 flex overflow-hidden">
				{/* Files Sidebar */}
				<div className="w-80 border-r border-gray-700 bg-gray-900 flex flex-col">
					<div className="p-4 border-b border-gray-700">
						<h2 className="text-sm font-semibold text-gray-300 mb-3">Files in Collection</h2>
					</div>
					<div className="flex-1 overflow-y-auto p-4 space-y-2">
						{files.map((file) => (
							<div
								key={file.id}
								className="p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer"
								onClick={() => router.push(`/document/${file.id}`)}
							>
								<div className="flex items-center gap-2 mb-1">
									<svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
									</svg>
									<span className="text-sm text-gray-300 truncate flex-1">{file.name}</span>
								</div>
								<div className="text-xs text-gray-500">
									{new Date(file.createdAt).toLocaleDateString()}
								</div>
							</div>
						))}
					</div>
				</div>

				{/* Chat Area */}
				<div className="flex-1 flex flex-col">
					{/* Messages */}
					<div className="flex-1 overflow-y-auto p-6 space-y-4">
						{messages.length === 0 ? (
							<div className="text-center text-gray-400 mt-20">
								<div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
									<svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
									</svg>
								</div>
								<p className="text-lg font-medium mb-2">Ask a question about your collection</p>
								<p className="text-sm">Your question will search across all {files.length} file{files.length !== 1 ? 's' : ''} in this collection</p>
							</div>
						) : (
							messages.map((msg, idx) => (
								<div
									key={idx}
									className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
								>
									<div
										className={`max-w-3xl rounded-lg p-4 ${
											msg.role === 'user'
												? 'bg-blue-600 text-white'
												: msg.isError
												? 'bg-red-500/20 text-red-400 border border-red-500/30'
												: 'bg-gray-800 text-gray-100'
										}`}
									>
										<div className="whitespace-pre-wrap">{msg.content}</div>
										{msg.citations && msg.citations.length > 0 && (
											<div className="mt-3 pt-3 border-t border-gray-700">
												<p className="text-xs text-gray-400 mb-2">Sources:</p>
												<div className="space-y-1">
													{msg.citations.map((cite: any, citeIdx: number) => (
														<div key={citeIdx} className="text-xs text-gray-400">
															• {cite.textSnippet?.slice(0, 100)}...
														</div>
													))}
												</div>
											</div>
										)}
									</div>
								</div>
							))
						)}
						{isAnswering && (
							<div className="flex justify-start">
								<div className="bg-gray-800 rounded-lg p-4">
									<div className="flex items-center gap-2">
										<div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
										<div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
										<div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
										<span className="ml-2 text-gray-400">Thinking...</span>
									</div>
								</div>
							</div>
						)}
						<div ref={chatEndRef} />
					</div>

					{/* Input Area */}
					<div className="p-4 border-t border-gray-700">
						<div className="flex gap-3 max-w-4xl mx-auto">
							<input
								type="text"
								value={question}
								onChange={(e) => setQuestion(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === 'Enter' && !e.shiftKey) {
										e.preventDefault();
										askQuestion();
									}
								}}
								placeholder={`Ask a question about ${files.length} file${files.length !== 1 ? 's' : ''}...`}
								disabled={isAnswering}
								className="flex-1 px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
							/>
							<button
								onClick={askQuestion}
								disabled={!question.trim() || isAnswering}
								className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isAnswering ? (
									<div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
								) : (
									<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
									</svg>
								)}
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export default function CollectionPage() {
	return (
		<Suspense fallback={
			<div className="min-h-screen bg-black flex items-center justify-center">
				<div className="text-center">
					<div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
					<p className="text-gray-400">Loading...</p>
				</div>
			</div>
		}>
			<CollectionContent />
		</Suspense>
	);
}
