let translationApiKey = null;

function getTranslationApiKey() {
	if (translationApiKey) return translationApiKey;
	const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
	if (!apiKey) {
		console.warn('GOOGLE_TRANSLATE_API_KEY is not set. Translation will fallback to AI-based translation.');
		return null;
	}
	translationApiKey = apiKey;
	return apiKey;
}

// Language code mapping
const languageCodeMap = {
	'english': 'en',
	'hindi': 'hi',
	'marathi': 'mr',
	'auto': 'en' // Default to English
};

// Fallback: Use AI for translation if Google Translate API is not available
async function translateWithAI(text, targetLang) {
	try {
		const { generateAnswer } = await import('./ai.js');
		const targetLanguageName = {
			'en': 'English',
			'hi': 'Hindi (हिंदी)',
			'mr': 'Marathi (मराठी)'
		}[targetLang] || 'English';
		
		const sourceLanguageName = {
			'en': 'Marathi or Hindi',
			'hi': 'English',
			'mr': 'English'
		}[targetLang] || 'the source language';
		
		const systemPrompt = `You are a professional translator. Translate the following text from ${sourceLanguageName} to ${targetLanguageName}. 
		- Maintain the exact meaning and context
		- Preserve all important details
		- Only output the translation, nothing else
		- Do not add explanations, comments, or any other text`;
		const translated = await generateAnswer(systemPrompt, [{ role: 'user', content: text }], 'english');
		const cleaned = translated.trim();
		
		// Remove common AI prefixes that might appear
		const prefixes = ['Translation:', 'Here is the translation:', 'The translation is:', 'Translated text:'];
		for (const prefix of prefixes) {
			if (cleaned.toLowerCase().startsWith(prefix.toLowerCase())) {
				return cleaned.substring(prefix.length).trim();
			}
		}
		
		return cleaned;
	} catch (error) {
		console.error('AI translation error:', error);
		throw error;
	}
}

/**
 * Translate text using Google Translate API (with AI fallback)
 * @param {string} text - Text to translate
 * @param {string} targetLang - Target language ('en', 'hi', 'mr')
 * @returns {Promise<string>} - Translated text
 */
export async function translateText(text, targetLang) {
	if (!text || typeof text !== 'string' || text.trim().length === 0) {
		console.warn('Empty text provided for translation');
		return text;
	}
	
	const apiKey = getTranslationApiKey();
	
	// Use Google Translate REST API if available
	if (apiKey) {
		try {
			const axios = (await import('axios')).default;
			const response = await axios.post(
				`https://translation.googleapis.com/language/translate/v2?key=${apiKey}`,
				{
					q: text,
					target: targetLang,
					format: 'text'
				},
				{
					headers: {
						'Content-Type': 'application/json',
					},
					timeout: 15000
				}
			);

			if (response.data && response.data.data && response.data.data.translations && response.data.data.translations.length > 0) {
				const translated = response.data.data.translations[0].translatedText;
				console.log(`Google Translate: "${text}" → "${translated}"`);
				return translated;
			}
			throw new Error('No translation returned from API');
		} catch (error) {
			console.warn('Google Translate API error, falling back to AI translation:', error.message);
			// Fallback to AI translation
			return translateWithAI(text, targetLang);
		}
	}
	
	// Fallback to AI translation if API key not set
	console.log('Using AI-based translation (no Google Translate API key)');
	return translateWithAI(text, targetLang);
}

/**
 * Translate text to a specific language
 * @param {string} text - Text to translate
 * @param {string} targetLanguage - Target language ('english', 'hindi', 'marathi', 'auto')
 * @param {string} sourceLanguage - Optional source language for better translation accuracy
 * @returns {Promise<string>} - Translated text
 */
export async function translateToLanguage(text, targetLanguage, sourceLanguage = null) {
	const langCode = languageCodeMap[targetLanguage.toLowerCase()] || 'en';
	
	// If source language is provided and using Google Translate, use it for better accuracy
	const apiKey = getTranslationApiKey();
	if (apiKey && sourceLanguage) {
		const sourceLangCode = languageCodeMap[sourceLanguage.toLowerCase()] || null;
		if (sourceLangCode && sourceLangCode !== langCode) {
			try {
				const axios = (await import('axios')).default;
				const response = await axios.post(
					`https://translation.googleapis.com/language/translate/v2?key=${apiKey}`,
					{
						q: text,
						source: sourceLangCode,
						target: langCode,
						format: 'text'
					},
					{
						headers: {
							'Content-Type': 'application/json',
						},
						timeout: 15000
					}
				);

				if (response.data && response.data.data && response.data.data.translations && response.data.data.translations.length > 0) {
					const translated = response.data.data.translations[0].translatedText;
					console.log(`Google Translate [${sourceLangCode}→${langCode}]: "${text}" → "${translated}"`);
					return translated;
				}
			} catch (error) {
				console.warn('Google Translate with source language failed, trying without:', error.message);
			}
		}
	}
	
	return translateText(text, langCode);
}

