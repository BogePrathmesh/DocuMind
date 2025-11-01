"use client";
import { useEffect, useRef, useState } from 'react';
import { API_BASE, apiHeaders } from '@/components/api';
import { useRouter } from 'next/navigation';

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

export default function DashboardPage() {
	const router = useRouter();
	const wsId = useWorkspaceId();
	const token = typeof window !== 'undefined' ? localStorage.getItem('documind_token') : null;
	
	useEffect(() => {
		if (typeof window === 'undefined') return;
		if (!token) {
			router.push('/login');
			return;
		}
		loadChats();
		loadFiles();
	}, [token, router, wsId]);

	const [chats, setChats] = useState<any[]>([]);
	const [files, setFiles] = useState<any[]>([]);
	const [chatSearch, setChatSearch] = useState('');
	const [uploading, setUploading] = useState(false);
	const [uploadProgress, setUploadProgress] = useState(0);
	const [uploadSuccess, setUploadSuccess] = useState('');
	const [errorMsg, setErrorMsg] = useState('');
	const [dragOver, setDragOver] = useState(false);
	const [clearingHistory, setClearingHistory] = useState(false);
	const [showUrlUpload, setShowUrlUpload] = useState(false);
	const [urlInput, setUrlInput] = useState('');
	const [uploadingFromUrl, setUploadingFromUrl] = useState(false);
	const fileInputRef = useRef<HTMLInputElement|null>(null);

	function handleUnauthorized() {
		localStorage.removeItem('documind_token');
		localStorage.removeItem('documind_workspaces');
		router.push('/login');
	}

	async function loadChats(){
		if (!wsId) return;
		const res = await fetch(`${API_BASE}/history/chats?workspaceId=${wsId}`, { headers: apiHeaders() });
		if (res.status === 401) return handleUnauthorized();
		setChats(await res.json());
	}
	
	async function loadFiles(){
		if (!wsId) return;
		const res = await fetch(`${API_BASE}/files?workspaceId=${wsId}`, { headers: apiHeaders() });
		if (res.status === 401) return handleUnauthorized();
		setFiles(await res.json());
	}

	async function clearChatHistory() {
		if (!wsId || clearingHistory) return;
		
		setClearingHistory(true);
		setErrorMsg('');
		
		try {
			const res = await fetch(`${API_BASE}/history/chats?workspaceId=${wsId}`, {
				method: 'DELETE',
				headers: apiHeaders()
			});
			
			if (res.status === 401) {
				handleUnauthorized();
				return;
			}
			
			if (res.ok) {
				setChats([]);
				setUploadSuccess('✅ Chat history cleared successfully!');
				setTimeout(() => setUploadSuccess(''), 3000);
			} else {
				const data = await res.json();
				setErrorMsg(data.error || 'Failed to clear chat history');
			}
		} catch (error: any) {
			setErrorMsg(`Failed to clear chat history: ${error.message}`);
		} finally {
			setClearingHistory(false);
		}
	}

	async function handleUrlUpload() {
		if (!urlInput.trim()) {
			setErrorMsg('Please enter a valid URL');
			return;
		}

		setUploadingFromUrl(true);
		setErrorMsg('');
		setUploadSuccess('');

		try {
			const res = await fetch(`${API_BASE}/files/upload-url`, {
				method: 'POST',
				headers: apiHeaders(),
				body: JSON.stringify({
					url: urlInput.trim(),
					workspaceId: wsId
				})
			});

			if (res.status === 401) {
				handleUnauthorized();
				return;
			}

			const data = await res.json();
			if (!res.ok) {
				setErrorMsg(data.error || 'Failed to upload file from URL');
				return;
			}

			setUploadSuccess(`✅ File "${data.name}" uploaded successfully from URL! Redirecting to document viewer...`);
			setUrlInput('');
			loadFiles();
			
			setTimeout(() => {
				setShowUrlUpload(false);
				router.push(`/document/${data.id}`);
			}, 1500);
		} catch (error: any) {
			setErrorMsg(`Failed to upload from URL: ${error.message}`);
		} finally {
			setUploadingFromUrl(false);
		}
	}

	async function onUpload(files: FileList | null) {
		const f = files?.[0];
		if (!f) return;
		
		setUploading(true);
		setUploadProgress(0);
		setUploadSuccess('');
		setErrorMsg('');
		
		const form = new FormData();
		form.append('file', f);
		if (wsId) form.append('workspaceId', wsId);
		
		try {
			// Create XMLHttpRequest for progress tracking
			const xhr = new XMLHttpRequest();
			
			// Track upload progress
			xhr.upload.addEventListener('progress', (event) => {
				if (event.lengthComputable) {
					const percentComplete = Math.round((event.loaded / event.total) * 100);
					setUploadProgress(percentComplete);
				}
			});
			
			// Handle response
			xhr.addEventListener('load', () => {
				if (xhr.status === 401) {
					handleUnauthorized();
					return;
				}
				
				try {
					const data = JSON.parse(xhr.responseText);
					if (xhr.status >= 200 && xhr.status < 300) {
						setUploadSuccess(`✅ File "${f.name}" uploaded successfully! Redirecting to document viewer...`);
						loadFiles();
						// Redirect to document viewer after successful upload
						setTimeout(() => {
							router.push(`/document/${data.id}`);
						}, 1500);
					} else {
						setErrorMsg(data.error || 'Upload failed');
					}
				} catch (parseError) {
					setErrorMsg('Upload failed: Invalid response from server');
				}
				
				setUploading(false);
				setUploadProgress(0);
				if (fileInputRef.current) fileInputRef.current.value = '';
			});
			
			// Handle errors
			xhr.addEventListener('error', () => {
				setErrorMsg('Upload failed: Network error');
				setUploading(false);
				setUploadProgress(0);
				if (fileInputRef.current) fileInputRef.current.value = '';
			});
			
			// Handle abort
			xhr.addEventListener('abort', () => {
				setErrorMsg('Upload cancelled');
				setUploading(false);
				setUploadProgress(0);
				if (fileInputRef.current) fileInputRef.current.value = '';
			});
			
			// Start upload
			xhr.open('POST', `${API_BASE}/files/upload`);
			xhr.setRequestHeader('Authorization', apiHeaders().Authorization || '');
			xhr.send(form);
			
		} catch (err: any) {
			setErrorMsg(`Upload failed: ${err.message}`);
			setUploading(false);
			setUploadProgress(0);
			if (fileInputRef.current) fileInputRef.current.value = '';
		}
	}

	function handleDragOver(e: React.DragEvent) {
		e.preventDefault();
		setDragOver(true);
	}

	function handleDragLeave(e: React.DragEvent) {
		e.preventDefault();
		setDragOver(false);
	}

	function handleDrop(e: React.DragEvent) {
		e.preventDefault();
		setDragOver(false);
		if (!uploading) {
			onUpload(e.dataTransfer.files);
		}
	}

	const filteredChats = chats.filter((c:any)=> c.title?.toLowerCase().includes(chatSearch.toLowerCase()));

	return (
		<div className="min-h-screen bg-black flex">
			{/* Left Sidebar - Chat History */}
			<div className="w-80 bg-gray-900 border-r border-gray-700 flex flex-col">
				{/* Header */}
				<div className="p-4 border-b border-gray-700">
					<div className="flex items-center gap-3 mb-4">
						<div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
							<svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
							</svg>
						</div>
						<span className="text-xl font-bold text-white">DocuMind</span>
					</div>
					
					{/* Search */}
					<div className="relative">
						<input 
							className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
							placeholder="Search file name..." 
							value={chatSearch}
							onChange={e => setChatSearch(e.target.value)}
						/>
						<svg className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
						</svg>
					</div>
					
					{/* Clear Chat History Button */}
					{chats.length > 0 && (
						<button 
							onClick={clearChatHistory}
							disabled={clearingHistory}
							className="w-full mt-3 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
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
									Clear Chat History
								</div>
							)}
						</button>
					)}
				</div>

				{/* Chat History */}
				<div className="flex-1 overflow-y-auto p-4">
					<div className="space-y-2">
						{filteredChats.map((chat: any) => (
							<div key={chat.id} className="p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer">
								<div className="flex items-center gap-2 mb-1">
									<svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
									</svg>
									<span className="text-sm text-gray-300 truncate">{chat.title}</span>
								</div>
								<div className="text-xs text-gray-500">
									{new Date(chat.createdAt).toLocaleDateString()}
								</div>
							</div>
						))}
						
						{/* Uploaded Files */}
						{files.length > 0 && (
							<div className="mt-6">
								<h3 className="text-sm font-medium text-gray-400 mb-3">Uploaded Files</h3>
								<div className="space-y-2">
									{files.map((file: any) => (
										<div 
											key={file.id} 
											className="p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer"
											onClick={() => router.push(`/document/${file.id}`)}
										>
											<div className="flex items-center gap-2 mb-1">
												<svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
													<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
												</svg>
												<span className="text-sm text-gray-300 truncate">{file.name}</span>
											</div>
											<div className="text-xs text-gray-500">
												{new Date(file.createdAt).toLocaleDateString()}
											</div>
										</div>
									))}
								</div>
							</div>
						)}
					</div>
				</div>

				{/* Bottom Sign In Prompt */}
				<div className="p-4 border-t border-gray-700">
					<button 
						onClick={() => router.push('/login')}
						className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
					>
						Sign in to save the chat about your uploads
					</button>
				</div>
			</div>

			{/* Main Content Area */}
			<div className="flex-1 flex flex-col">
				{/* Header */}
				<div className="p-6 border-b border-gray-700">
					<h1 className="text-2xl font-bold text-white">Upload & Chat with Documents</h1>
					<p className="text-gray-400 mt-1">Upload your documents and start chatting with AI</p>
				</div>

				{/* Main Content */}
				<div className="flex-1 p-6">
					{/* Upload Progress/Success/Error Messages */}
					{uploading && (
						<div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
							<div className="flex items-center justify-between mb-2">
								<p className="text-blue-400">📤 Uploading file...</p>
								<span className="text-blue-400 text-sm font-medium">{uploadProgress}%</span>
							</div>
							<div className="w-full bg-gray-700 rounded-full h-2">
								<div 
									className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300 ease-out"
									style={{ width: `${uploadProgress}%` }}
								></div>
							</div>
						</div>
					)}
					{uploadSuccess && (
						<div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
							<p className="text-green-400">{uploadSuccess}</p>
						</div>
					)}
					{errorMsg && (
						<div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
							<p className="text-red-400">{errorMsg}</p>
						</div>
					)}

					{/* Upload Options */}
					<div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
						{/* File Upload */}
						<div 
							className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer ${
								uploading 
									? 'border-blue-500 bg-blue-500/5' 
									: dragOver
									? 'border-blue-500 bg-blue-500/10'
									: 'border-gray-600 hover:border-blue-500'
							}`}
							onClick={() => !uploading && fileInputRef.current?.click()}
							onDragOver={handleDragOver}
							onDragLeave={handleDragLeave}
							onDrop={handleDrop}
						>
							{uploading ? (
								<>
									<div className="w-16 h-16 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
										<svg className="w-8 h-8 text-white animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
										</svg>
									</div>
									<h3 className="text-lg font-semibold text-white mb-2">Uploading...</h3>
									<p className="text-blue-400 mb-4">{uploadProgress}% complete</p>
									<div className="w-full bg-gray-700 rounded-full h-2 mb-4">
										<div 
											className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300 ease-out"
											style={{ width: `${uploadProgress}%` }}
										></div>
									</div>
								</>
							) : (
								<>
									<div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center mx-auto mb-4">
										<svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
										</svg>
									</div>
									<h3 className="text-lg font-semibold text-white mb-2">Upload Documents</h3>
									<p className="text-gray-400 mb-4">
										{dragOver ? 'Drop file here to upload' : 'Click or drag and drop to upload'}
									</p>
								</>
							)}
							<input 
								ref={fileInputRef}
								type="file" 
								className="hidden" 
								onChange={(e) => onUpload(e.target.files)} 
								accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.gif,.bmp,.webp" 
								disabled={uploading}
							/>
						</div>

						{/* Collection Upload */}
						<div className="border-2 border-dashed border-gray-600 rounded-2xl p-8 text-center hover:border-green-500 transition-colors cursor-pointer">
							<div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center mx-auto mb-4">
								<svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v2H8V5z" />
								</svg>
							</div>
							<h3 className="text-lg font-semibold text-white mb-2">New Collection</h3>
							<p className="text-gray-400 mb-4">Drag and drop folder as collection</p>
							<p className="text-sm text-gray-500">Chat with multiple docs in one go</p>
						</div>
					</div>

					{/* Alternative Upload Methods */}
					<div className="mt-8 max-w-4xl mx-auto">
						<div className="flex flex-wrap gap-4 justify-center">
							<button 
								onClick={() => setShowUrlUpload(true)}
								disabled={uploading || uploadingFromUrl}
								className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9v-9m0-9v9" />
								</svg>
								Upload files through URL
							</button>
							<button className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors">
								<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
								</svg>
								Chat with website
							</button>
						</div>
					</div>

					{/* Supported File Types */}
					<div className="mt-8 max-w-4xl mx-auto">
						<div className="flex flex-wrap gap-2 justify-center">
							{['pdf', 'doc', 'docx', 'txt', 'jpg', 'png', 'OCR'].map((type) => (
								<span key={type} className="px-3 py-1 bg-gray-800 text-gray-300 rounded-full text-sm">
									{type}
								</span>
							))}
						</div>
					</div>
				</div>
			</div>

			{/* URL Upload Modal */}
			{showUrlUpload && (
				<div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
					<div className="bg-gray-900 rounded-lg p-6 max-w-lg w-full mx-4 border border-gray-700">
						<div className="flex items-center justify-between mb-4">
							<h2 className="text-xl font-bold text-white">Upload File from URL</h2>
							<button 
								onClick={() => {
									setShowUrlUpload(false);
									setUrlInput('');
									setErrorMsg('');
								}}
								disabled={uploadingFromUrl}
								className="text-gray-400 hover:text-white disabled:opacity-50"
							>
								<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
								</svg>
							</button>
						</div>
						
						<div className="mb-4">
							<label className="block text-sm text-gray-300 mb-2">File URL</label>
							<input 
								type="url"
								value={urlInput}
								onChange={(e) => setUrlInput(e.target.value)}
								placeholder="https://example.com/document.pdf"
								disabled={uploadingFromUrl}
								className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
								onKeyDown={(e) => {
									if (e.key === 'Enter' && !uploadingFromUrl && urlInput.trim()) {
										handleUrlUpload();
									}
								}}
							/>
							<p className="text-xs text-gray-400 mt-2">
								Supported formats: PDF, DOCX, TXT, JPG, PNG, GIF, BMP, WEBP
							</p>
						</div>

						{errorMsg && (
							<div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
								<p className="text-red-400 text-sm">{errorMsg}</p>
							</div>
						)}

						<div className="flex gap-3">
							<button
								onClick={handleUrlUpload}
								disabled={!urlInput.trim() || uploadingFromUrl}
								className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{uploadingFromUrl ? (
									<div className="flex items-center justify-center gap-2">
										<svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
										</svg>
										Uploading...
									</div>
								) : (
									'Upload'
								)}
							</button>
							<button
								onClick={() => {
									setShowUrlUpload(false);
									setUrlInput('');
									setErrorMsg('');
								}}
								disabled={uploadingFromUrl}
								className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}