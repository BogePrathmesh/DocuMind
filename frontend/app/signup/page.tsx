"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { API_BASE } from '@/components/api';

export default function SignupPage() {
	const [name, setName] = useState('');
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const router = useRouter();

	async function onSubmit(e: React.FormEvent) {
		e.preventDefault();
		setLoading(true); setError('');
		try {
			const res = await fetch(`${API_BASE}/auth/signup`, {
				method: 'POST', headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name, email, password })
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || 'Signup failed');
			localStorage.setItem('documind_token', data.token);
			localStorage.setItem('documind_workspaces', JSON.stringify(data.workspaces));
			router.push('/dashboard');
		} catch (e: any) { setError(e.message); } finally { setLoading(false); }
	}

	return (
		<div className="min-h-screen bg-black flex items-center justify-center px-4">
			{/* Background pattern */}
			<div className="absolute inset-0 opacity-20">
				<div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(120,119,198,0.3),transparent_50%)] animate-pulse"></div>
			</div>

			<div className="relative z-10 w-full max-w-md">
				{/* Logo and title */}
				<div className="text-center mb-8">
					<Link href="/" className="inline-flex items-center gap-3 mb-6">
						<div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
							<svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
							</svg>
						</div>
						<span className="text-2xl font-bold text-white">DocuMind</span>
					</Link>
					<h1 className="text-3xl font-bold text-white mb-2">Create your account</h1>
					<p className="text-gray-400">Start your journey with DocuMind today</p>
				</div>

				{/* Signup form */}
				<div className="bg-gray-900/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-8">
					<form onSubmit={onSubmit} className="space-y-6">
						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">Full Name</label>
							<input 
								className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300" 
								placeholder="Enter your full name" 
								value={name} 
								onChange={e=>setName(e.target.value)} 
								required
							/>
						</div>

						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">Email</label>
							<input 
								className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300" 
								placeholder="Enter your email" 
								type="email"
								value={email} 
								onChange={e=>setEmail(e.target.value)} 
								required
							/>
						</div>
						
						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
							<input 
								className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300" 
								placeholder="Create a password" 
								type="password"
								value={password} 
								onChange={e=>setPassword(e.target.value)} 
								required
							/>
						</div>

						{error && (
							<div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
								<p className="text-red-400 text-sm">{error}</p>
							</div>
						)}

						<button 
							className="w-full py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none" 
							disabled={loading}
						>
							{loading ? (
								<div className="flex items-center justify-center gap-2">
									<div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
									Creating account...
								</div>
							) : (
								'Create Account'
							)}
						</button>
					</form>

					{/* Login link */}
					<div className="mt-6 text-center">
						<p className="text-gray-400">
							Already have an account?{' '}
							<Link href="/login" className="text-blue-400 hover:text-blue-300 transition-colors duration-300">
								Sign in
							</Link>
						</p>
					</div>
				</div>

				{/* Trust indicators */}
				<div className="mt-8 text-center">
					<div className="flex items-center justify-center gap-2 text-gray-400 text-sm">
						<svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
						</svg>
						<span>100% Free • No Credit Card Required</span>
					</div>
				</div>
			</div>
		</div>
	);
}
