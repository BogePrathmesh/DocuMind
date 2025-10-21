"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function HomePage() {
	const [isLoaded, setIsLoaded] = useState(false);

	useEffect(() => {
		setIsLoaded(true);
	}, []);

	return (
		<div className="min-h-screen bg-black relative overflow-hidden">
			{/* Animated background pattern */}
			<div className="absolute inset-0 opacity-20">
				<div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(120,119,198,0.3),transparent_50%)] animate-pulse"></div>
				<div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(68,68,68,0.1)_50%,transparent_75%)] bg-[length:20px_20px] animate-pulse"></div>
			</div>

			{/* Main content */}
			<div className="relative z-10">
				{/* Hero Section */}
				<div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
					{/* Main headline with animation */}
					<div className={`transition-all duration-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						<h1 className="text-6xl md:text-8xl font-bold text-white mb-6 leading-tight">
							Where{' '}
							<span className="relative inline-block">
								<span className="bg-gradient-to-r from-purple-400 via-blue-500 to-cyan-400 bg-clip-text text-transparent animate-pulse">
									DOC
								</span>
								<div className="absolute -inset-1 bg-gradient-to-r from-purple-400 via-blue-500 to-cyan-400 rounded-lg blur opacity-30 animate-pulse"></div>
							</span>
							{' '}Speaks Accurately
						</h1>
					</div>

					{/* Subtitle with delay */}
					<div className={`transition-all duration-1000 delay-300 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						<p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-2xl">
							Answers You Can Trust. Sources You Can See.
						</p>
					</div>

					{/* CTA Buttons with delay */}
					<div className={`transition-all duration-1000 delay-500 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						<div className="flex flex-col sm:flex-row gap-4 items-center">
							<Link 
								href="/signup" 
								className="group relative px-8 py-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/25"
							>
								<span className="flex items-center gap-2">
									Try for Free
									<svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
									</svg>
								</span>
							</Link>
							<Link 
								href="/login" 
								className="px-8 py-4 border border-gray-600 text-white font-semibold rounded-lg hover:bg-gray-800 hover:border-gray-500 transition-all duration-300"
							>
								Sign In
							</Link>
						</div>
					</div>

					{/* Trust indicators */}
					<div className={`transition-all duration-1000 delay-700 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						<div className="mt-12 flex items-center gap-2 text-gray-400">
							<div className="flex text-yellow-400">
								{[...Array(5)].map((_, i) => (
									<svg key={i} className="w-4 h-4 fill-current" viewBox="0 0 20 20">
										<path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
									</svg>
								))}
							</div>
							<span className="text-sm">4.7</span>
							<span className="text-sm">Loved by 1,000,000+ Global Users</span>
						</div>
					</div>
				</div>

				{/* Feature Cards Section */}
				<div className="py-20 px-4">
					<div className="max-w-7xl mx-auto">
						<div className="grid md:grid-cols-2 gap-8">
							{/* Left Card - Document Analysis */}
							<div className={`transition-all duration-1000 delay-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
								<div className="bg-gray-900/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-8 hover:border-blue-500/50 transition-all duration-300">
									<div className="flex items-center gap-4 mb-6">
										<div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
											<svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
											</svg>
										</div>
										<h3 className="text-2xl font-bold text-white">Smart Document Analysis</h3>
									</div>
									<p className="text-gray-300 mb-6">
										Upload any document format and get instant AI-powered insights. Our advanced analysis extracts key information, generates summaries, and answers your questions with cited sources.
									</p>
									<div className="flex items-center gap-2 text-blue-400">
										<span className="text-sm">Read Smart</span>
										<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
										</svg>
									</div>
								</div>
							</div>

							{/* Right Card - Interactive Chat */}
							<div className={`transition-all duration-1000 delay-1200 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
								<div className="bg-gray-900/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-8 hover:border-green-500/50 transition-all duration-300">
									<div className="flex items-center gap-4 mb-6">
										<div className="w-12 h-12 bg-gradient-to-r from-green-500 to-cyan-600 rounded-lg flex items-center justify-center">
											<svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
											</svg>
										</div>
										<h3 className="text-2xl font-bold text-white">Ask Anything</h3>
									</div>
									<p className="text-gray-300 mb-6">
										Chat with your documents in natural language. Get instant answers, translations, and insights. Our AI understands context and provides accurate, source-backed responses.
									</p>
									<div className="flex items-center gap-2 text-green-400">
										<span className="text-sm">Ask Anything</span>
										<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
										</svg>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* Bottom CTA Section */}
				<div className={`py-20 px-4 text-center transition-all duration-1000 delay-1400 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
					<div className="max-w-4xl mx-auto">
						<h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
							With <span className="bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">TapSource™</span>
						</h2>
						<p className="text-xl text-gray-300 mb-8">
							Answers and Origins Hold Hands
						</p>
						<Link 
							href="/signup" 
							className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105"
						>
							Sign Up for Free
							<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
							</svg>
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
}



