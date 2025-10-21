"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NavBar() {
	const [authed, setAuthed] = useState(false);
	const router = useRouter();
	
	useEffect(() => {
		const token = typeof window !== 'undefined' ? localStorage.getItem('documind_token') : null;
		setAuthed(Boolean(token));
	}, []);

	function logout() {
		localStorage.removeItem('documind_token');
		localStorage.removeItem('documind_workspaces');
		setAuthed(false);
		router.push('/login');
	}

	return (
		<div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
			{/* Logo and Brand */}
			<Link href="/" className="flex items-center gap-3 group">
				<div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
					<svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
					</svg>
				</div>
				<span className="text-xl font-bold text-white">DocuMind</span>
			</Link>


			{/* Action Buttons */}
			<div className="flex items-center gap-4">
				{authed ? (
					<>
						<Link 
							href="/dashboard" 
							className="text-gray-300 hover:text-white transition-colors duration-300"
						>
							Dashboard
						</Link>
						<button 
							onClick={logout}
							className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all duration-300"
						>
							Logout
						</button>
					</>
				) : (
					<>
						<Link 
							href="/login" 
							className="text-gray-300 hover:text-white transition-colors duration-300"
						>
							Sign In
						</Link>
						<Link 
							href="/signup" 
							className="group relative px-6 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105"
						>
							<span className="flex items-center gap-2">
								Try for Free
								<svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
								</svg>
							</span>
						</Link>
					</>
				)}
			</div>
		</div>
	);
}



