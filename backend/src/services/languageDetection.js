import { franc } from 'franc';

/**
 * Detects the language of the input text
 * @param {string} text - The text to detect language from
 * @returns {string} - Language code: 'marathi', 'hindi', 'english', or 'auto'
 */
export function detectLanguage(text) {
	if (!text || typeof text !== 'string' || text.trim().length === 0) {
		return 'auto';
	}

	// Clean the text for better detection
	const cleanedText = text.trim().substring(0, 500); // Use first 500 chars for detection
	
	try {
		// Detect language using franc
		const langCode = franc(cleanedText);
		
		// Map franc language codes to our language identifiers
		const languageMap = {
			'mar': 'marathi',
			'hin': 'hindi',
			'eng': 'english',
			'mai': 'hindi', // Maithili is related to Hindi
			'urd': 'hindi', // Urdu is related to Hindi
		};

		// Check if detected language is in our map
		if (langCode && langCode.length >= 3) {
			const prefix = langCode.substring(0, 3);
			if (languageMap[prefix]) {
				return languageMap[prefix];
			}
		}

		// Check for Devanagari script (used by Hindi and Marathi)
		const devanagariRegex = /[\u0900-\u097F]/;
		if (devanagariRegex.test(cleanedText)) {
			// Try to distinguish between Hindi and Marathi
			// Simple heuristic: Check for common Marathi words
			const marathiWords = ['आहे', 'म्हणून', 'आणि', 'किंवा', 'मग', 'तेव्हा'];
			const hindiWords = ['है', 'क्या', 'हो', 'को', 'से', 'में'];
			
			const marathiCount = marathiWords.filter(word => cleanedText.includes(word)).length;
			const hindiCount = hindiWords.filter(word => cleanedText.includes(word)).length;
			
			if (marathiCount > hindiCount) {
				return 'marathi';
			} else if (hindiCount > 0) {
				return 'hindi';
			}
			// Default to Hindi if Devanagari but can't distinguish
			return 'hindi';
		}

		// Default to English if Latin script or unknown
		return 'english';
	} catch (error) {
		console.error('Language detection error:', error);
		return 'auto';
	}
}

