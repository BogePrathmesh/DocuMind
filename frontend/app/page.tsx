"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function HomePage() {
	const [isLoaded, setIsLoaded] = useState(false);

	useEffect(() => {
		setIsLoaded(true);
	}, []);

	return (
		<div className="min-h-screen bg-background dark:bg-background-dark transition-colors duration-300">
			{/* Hero Section */}
			<section className="relative px-4 sm:px-6 lg:px-8 pt-20 pb-32 overflow-hidden">
				<div className="max-w-7xl mx-auto">
					<div className="text-center max-w-4xl mx-auto">
						{/* Main headline */}
						<h1 className={`text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold text-accent dark:text-accent-dark mb-6 leading-tight font-serif transition-all duration-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							Streamline Your Team, Supercharge Your Workflow
						</h1>
						
						{/* Subtitle */}
						<p className={`text-lg sm:text-xl md:text-2xl text-muted dark:text-muted-dark mb-10 max-w-2xl mx-auto transition-all duration-1000 delay-300 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							Everything Your Team Needs to Work Smarter
						</p>

						{/* CTA Button */}
						<div className={`transition-all duration-1000 delay-500 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<Link 
								href="/signup" 
								className="inline-block px-8 py-4 bg-accent dark:bg-white text-white dark:text-accent rounded-lg hover:bg-opacity-90 dark:hover:bg-opacity-90 transition-all duration-300 transform hover:scale-105 shadow-lg font-semibold text-lg"
							>
								Get started for Free
							</Link>
						</div>

						{/* Team Members Visual */}
						<div className={`mt-16 transition-all duration-1000 delay-700 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="relative h-32 sm:h-40 flex items-center justify-center">
								<div className="absolute inset-0 bg-beige-200 dark:bg-gray-700 rounded-full blur-3xl opacity-50"></div>
								<div className="relative flex items-center -space-x-4 sm:-space-x-6">
									{[...Array(6)].map((_, i) => (
										<div 
											key={i}
											className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-beige-300 dark:from-gray-600 to-olive-600 border-4 border-white dark:border-gray-800 shadow-lg overflow-hidden"
											style={{ 
												transform: `rotate(${i * 15 - 45}deg) translateY(-${Math.sin(i * 0.5) * 10}px)`,
												zIndex: 6 - i
											}}
										>
											<div className="w-full h-full flex items-center justify-center text-white font-bold text-sm">
												{String.fromCharCode(65 + i)}
											</div>
										</div>
									))}
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Feature Overview Section */}
			<section className="py-16 px-4 sm:px-6 lg:px-8 bg-card/50 dark:bg-card-dark/30 transition-colors duration-300">
				<div className="max-w-7xl mx-auto">
					<div className="grid md:grid-cols-3 gap-8">
						{/* Real-Time Collaboration */}
						<div className={`text-center transition-all duration-1000 delay-300 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="mb-4">
								<div className="inline-block p-4 bg-olive-600/10 dark:bg-olive-600/20 rounded-xl">
									<svg className="w-8 h-8 text-olive-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
									</svg>
								</div>
							</div>
							<h3 className="text-xl font-semibold text-accent dark:text-accent-dark mb-3">Real-Time Collaboration</h3>
							<p className="text-muted dark:text-muted-dark text-sm leading-relaxed">
								Work together seamlessly with your team in real-time. Share documents, chat instantly, and collaborate on projects.
							</p>
						</div>

						{/* Task & Project Tracking */}
						<div className={`text-center transition-all duration-1000 delay-500 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="mb-4">
								<div className="inline-block p-4 bg-olive-600/10 rounded-xl">
									<svg className="w-8 h-8 text-olive-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
									</svg>
								</div>
							</div>
							<h3 className="text-xl font-semibold text-accent dark:text-accent-dark mb-3">Task & Project Tracking</h3>
							<p className="text-muted dark:text-muted-dark text-sm leading-relaxed">
								Stay organized with powerful task management. Track progress, set deadlines, and never miss a beat.
							</p>
						</div>

						{/* Performance Insights */}
						<div className={`text-center transition-all duration-1000 delay-700 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="mb-4">
								<div className="inline-block p-4 bg-olive-600/10 dark:bg-olive-600/20 rounded-xl">
									<svg className="w-8 h-8 text-olive-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
									</svg>
								</div>
							</div>
							<h3 className="text-xl font-semibold text-accent dark:text-accent-dark mb-3">Performance Insights</h3>
							<p className="text-muted dark:text-muted-dark text-sm leading-relaxed">
								Get detailed analytics and insights to make data-driven decisions and improve your team's productivity.
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Detailed Features Section */}
			<section className="py-20 px-4 sm:px-6 lg:px-8">
				<div className="max-w-7xl mx-auto">
					<h2 className={`text-3xl sm:text-4xl md:text-5xl font-bold text-accent dark:text-accent-dark text-center mb-4 font-serif transition-all duration-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						Everything Your Team Needs to Work Smarter
					</h2>
					<p className={`text-lg text-muted dark:text-muted-dark text-center mb-16 max-w-2xl mx-auto transition-all duration-1000 delay-200 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						Comprehensive tools designed to streamline workflows and boost productivity
					</p>

					{/* Feature Grid */}
					<div className="grid md:grid-cols-2 gap-6 lg:gap-8">
						{/* Built-In Team Chat */}
						<div className={`group relative overflow-hidden rounded-2xl bg-olive-600 text-white transition-all duration-1000 delay-300 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="absolute inset-0 bg-gradient-to-br from-olive-600 to-olive-800 opacity-90"></div>
							<div className="relative p-8 md:p-12 h-full flex flex-col justify-center min-h-[300px]">
								<h3 className="text-2xl md:text-3xl font-bold mb-4">Built-In Team Chat</h3>
								<p className="text-olive-100 text-lg leading-relaxed mb-6">
									Communicate seamlessly with your team. Share files, create channels, and keep everyone in the loop.
								</p>
								<Link href="/signup" className="inline-flex items-center gap-2 text-white font-semibold hover:gap-4 transition-all">
									Learn more
									<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
									</svg>
								</Link>
							</div>
						</div>

						{/* Task Assignment */}
						<div className={`bg-card dark:bg-card-dark border border-beige-200 dark:border-gray-700 rounded-2xl p-8 md:p-12 transition-all duration-300 hover:shadow-lg transition-all duration-1000 delay-400 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<h3 className="text-2xl md:text-3xl font-bold text-accent dark:text-accent-dark mb-4">Task Assignment</h3>
							<p className="text-muted dark:text-muted-dark text-lg leading-relaxed">
								Efficiently assign tasks to team members. Set priorities, track progress, and ensure nothing falls through the cracks.
							</p>
						</div>

						{/* Real-Time Scheduling */}
						<div className={`bg-card dark:bg-card-dark border border-beige-200 dark:border-gray-700 rounded-2xl p-8 md:p-12 transition-all duration-300 hover:shadow-lg transition-all duration-1000 delay-500 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<h3 className="text-2xl md:text-3xl font-bold text-accent dark:text-accent-dark mb-4">Real-Time Scheduling</h3>
							<p className="text-muted dark:text-muted-dark text-lg leading-relaxed">
								Plan and schedule your projects with ease. Visualize timelines, manage resources, and stay on track.
							</p>
						</div>

						{/* Progress Tracking */}
						<div className={`group relative overflow-hidden rounded-2xl bg-olive-600 text-white transition-all duration-1000 delay-600 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							<div className="absolute inset-0 bg-gradient-to-br from-olive-600 to-olive-800"></div>
							<div className="relative p-8 md:p-12">
								<div className="flex items-start gap-6">
									<div className="flex-1">
										<h3 className="text-2xl md:text-3xl font-bold mb-4">Progress Tracking</h3>
										<p className="text-olive-100 text-lg leading-relaxed mb-6">
											Monitor your team's progress with intuitive dashboards and real-time updates. Stay informed and make data-driven decisions.
										</p>
										<Link href="/signup" className="inline-flex items-center gap-2 text-white font-semibold hover:gap-4 transition-all">
											Get started
											<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
											</svg>
										</Link>
									</div>
									<div className="hidden lg:block">
										<div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
											<svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
											</svg>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Proven Results Section */}
			<section className="py-20 px-4 sm:px-6 lg:px-8 bg-beige-100/50 dark:bg-gray-800/30 transition-colors duration-300">
				<div className="max-w-7xl mx-auto">
					<div className="text-center mb-16">
						<h2 className={`text-3xl sm:text-4xl md:text-5xl font-bold text-accent dark:text-accent-dark mb-4 font-serif transition-all duration-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							Proven Results, Real Impact
						</h2>
						<p className={`text-lg text-muted dark:text-muted-dark max-w-2xl mx-auto transition-all duration-1000 delay-200 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
							See how teams are transforming their workflows with DocuMind
						</p>
					</div>

					{/* Stats Grid */}
					<div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
						{[
							{ label: 'Active Users', value: '100K+', delay: 'delay-300' }, 
							{ label: 'Documents Processed', value: '5M+', delay: 'delay-500' }, 
							{ label: 'Teams Trust Us', value: '10K+', delay: 'delay-700' }, 
							{ label: 'Satisfaction Rate', value: '98%', delay: 'delay-900' }
						].map((stat, i) => (
							<div 
								key={i}
								className={`text-center transition-all duration-1000 ${stat.delay} ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}
							>
								<div className="text-4xl md:text-5xl font-bold text-accent dark:text-accent-dark mb-2 font-serif">{stat.value}</div>
								<div className="text-muted dark:text-muted-dark text-sm font-medium">{stat.label}</div>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* Final CTA Section */}
			<section className="py-20 px-4 sm:px-6 lg:px-8">
				<div className="max-w-4xl mx-auto text-center">
					<h2 className={`text-3xl sm:text-4xl md:text-5xl font-bold text-accent dark:text-accent-dark mb-6 font-serif transition-all duration-1000 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						Ready to Transform Your Workflow?
					</h2>
					<p className={`text-lg text-muted dark:text-muted-dark mb-10 transition-all duration-1000 delay-200 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						Join thousands of teams already using DocuMind to work smarter, faster, and more efficiently.
					</p>
					<div className={`transition-all duration-1000 delay-400 ${isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
						<Link 
							href="/signup" 
							className="inline-block px-8 py-4 bg-accent dark:bg-white text-white dark:text-accent rounded-lg hover:bg-opacity-90 dark:hover:bg-opacity-90 transition-all duration-300 transform hover:scale-105 shadow-lg font-semibold text-lg"
						>
							Get started for Free
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}