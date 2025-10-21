import './globals.css';
import type { Metadata } from 'next';
import NavBar from '@/components/NavBar';

export const metadata: Metadata = {
	title: 'DocuMind',
	description: 'AI-Powered Knowledge Insights'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" className="dark">
			<body className="bg-black text-white">
				<header className="sticky top-0 backdrop-blur-md bg-black/80 border-b border-gray-800/50 z-50">
					<NavBar />
				</header>
				<main>{children}</main>
			</body>
		</html>
	);
}
