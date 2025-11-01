/**** @type {import('tailwindcss').Config} ****/
module.exports = {
	content: [
		"./app/**/*.{js,ts,jsx,tsx}",
		"./components/**/*.{js,ts,jsx,tsx}"
	],
	darkMode: 'class',
	theme: {
		extend: {
			colors: {
				background: {
					DEFAULT: '#F8F5F0',
					dark: '#0b0f14'
				},
				card: {
					DEFAULT: '#FFFFFF',
					dark: '#11161d'
				},
				accent: {
					DEFAULT: '#333333',
					dark: '#ffffff'
				},
				muted: {
					DEFAULT: '#666666',
					dark: '#9aa4af'
				},
				beige: {
					50: '#FEFDFB',
					100: '#F8F5F0',
					200: '#EDE8DF',
					300: '#D4C9B8'
				},
				olive: {
					600: '#5C7D6B',
					700: '#4A6656',
					800: '#3D5547'
				},
				rust: {
					400: '#C97D5B',
					500: '#B86A4A'
				}
			},
			fontFamily: {
				serif: ['Playfair Display', 'Georgia', 'serif'],
				sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
			}
		}
	},
	plugins: [],
};














