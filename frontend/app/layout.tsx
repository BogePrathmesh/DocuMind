import './globals.css';
import type { Metadata } from 'next';
import NavBar from '@/components/NavBar';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata: Metadata = {
	title: 'DocuMind',
	description: 'AI-Powered Knowledge Insights'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className="bg-background dark:bg-background-dark text-accent dark:text-accent-dark antialiased transition-colors duration-300">
				<ThemeProvider>
					<header className="sticky top-0 backdrop-blur-md bg-background/95 dark:bg-background-dark/95 border-b border-beige-200 dark:border-gray-700 z-50 shadow-sm">
						<NavBar />
					</header>
					<main>{children}</main>
				</ThemeProvider>
			</body>
		</html>
	);
}
