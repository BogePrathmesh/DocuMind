"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from './ThemeProvider';

export default function NavBar() {
	const [authed, setAuthed] = useState(false);
	const router = useRouter();
	const { theme, toggleTheme } = useTheme();
	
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
		<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
			{/* Logo and Brand */}
			<Link href="/" className="flex items-center gap-3 group">
				<div className="w-10 h-10 bg-accent dark:bg-white rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shadow-sm">
					<svg className="w-6 h-6 text-white dark:text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
					</svg>
				</div>
				<span className="text-2xl font-bold text-accent dark:text-accent-dark font-serif">DocuMind</span>
			</Link>

			{/* Right side actions */}
			<div className="flex items-center gap-4">
				{/* Dark Mode Toggle */}
				<button
					onClick={toggleTheme}
					className="p-2.5 rounded-lg bg-beige-200 dark:bg-gray-700 text-accent dark:text-accent-dark hover:bg-beige-300 dark:hover:bg-gray-600 transition-all duration-300"
					aria-label="Toggle dark mode"
					title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
				>
					{theme === 'light' ? (
						<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
						</svg>
					) : (
						<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
						</svg>
					)}
				</button>

				{authed ? (
					<>
						<Link 
							href="/dashboard" 
							className="text-muted dark:text-muted-dark hover:text-accent dark:hover:text-accent-dark transition-colors duration-200 font-medium text-sm hidden sm:block"
						>
							Dashboard
						</Link>
						<button 
							onClick={logout}
							className="px-5 py-2.5 bg-accent dark:bg-white text-white dark:text-accent rounded-lg hover:bg-opacity-90 dark:hover:bg-opacity-90 transition-all duration-300 text-sm font-semibold shadow-sm"
						>
							Logout
						</button>
					</>
				) : (
					<>
						<Link 
							href="/login" 
							className="text-muted dark:text-muted-dark hover:text-accent dark:hover:text-accent-dark transition-colors duration-200 font-medium text-sm"
						>
							Sign In
						</Link>
						<Link 
							href="/signup" 
							className="px-6 py-2.5 bg-accent dark:bg-white text-white dark:text-accent rounded-lg hover:bg-opacity-90 dark:hover:bg-opacity-90 transition-all duration-300 text-sm font-semibold shadow-sm transform hover:scale-105"
						>
							Get started
						</Link>
					</>
				)}
			</div>
		</div>
	);
}



