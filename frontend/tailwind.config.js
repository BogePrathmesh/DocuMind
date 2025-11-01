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
				background: '#0b0f14',
				card: '#11161d',
				accent: '#00E5FF',
				muted: '#9aa4af'
			}
		}
	},
	plugins: [],
};













