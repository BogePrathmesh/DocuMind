import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';

function resolveProvider() {
	const explicit = (process.env.PROVIDER || '').toLowerCase().trim();
	if (explicit === 'openai' || explicit === 'gemini') return explicit;
	// Auto-detect based on available keys when PROVIDER is not set
	if (process.env.OPENAI_API_KEY) return 'openai';
	if (process.env.GEMINI_API_KEY) return 'gemini';
	return 'openai';
}

let _openai = null;
function getOpenAI() {
	if (_openai) return _openai;
	const key = process.env.OPENAI_API_KEY;
	if (!key) return null;
	_openai = new OpenAI({ apiKey: key });
	return _openai;
}

let _gemini = null;
function getGemini() {
	if (_gemini) return _gemini;
	const key = process.env.GEMINI_API_KEY;
	if (!key) return null;
	_gemini = new GoogleGenerativeAI(key);
	return _gemini;
}

function normalizeGeminiModelName(name) {
	const n = (name || '').trim();
	if (!n) return 'gemini-2.0-flash-exp';
	// Common aliases or legacy names → current ones
	const map = {
		'gemini-1.5-flash': 'gemini-2.0-flash-exp',
		'gemini-1.5-pro': 'gemini-2.0-flash-exp',
		'gemini-1.0-pro': 'gemini-2.0-flash-exp',
		'gemini-1.5-flash-001': 'gemini-2.0-flash-exp',
		'gemini-1.5-pro-001': 'gemini-2.0-flash-exp',
		'gemini-1.0-pro-001': 'gemini-2.0-flash-exp',
		'gemini-pro': 'gemini-2.0-flash-exp',
		'flash': 'gemini-2.0-flash-exp',
		'pro': 'gemini-2.0-flash-exp'
	};
	return map[n] || n;
}

let _cachedGeminiTextModel = null;
async function resolveGeminiTextModel() {
	if (_cachedGeminiTextModel) return _cachedGeminiTextModel;
	const genai = getGemini();
	if (!genai) throw new Error('GEMINI_API_KEY is not set');
	const preferred = [
		normalizeGeminiModelName(process.env.GEMINI_MODEL || ''),
		'gemini-2.0-flash-exp',
		'gemini-1.5-flash',
		'gemini-1.5-pro'
	].filter(Boolean);
	try {
		const { models } = await genai.listModels();
		const available = new Set((models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name?.split('/').pop()).filter(Boolean));
		for (const name of preferred) {
			if (available.has(name)) { _cachedGeminiTextModel = name; return name; }
		}
		// Fallback: pick any available model that supports generateContent
		const any = (models || []).find(m => (m.supportedGenerationMethods || []).includes('generateContent'));
		if (any?.name) {
			_cachedGeminiTextModel = any.name.split('/').pop();
			return _cachedGeminiTextModel;
		}
	} catch (_) {
		// If listModels is not permitted, use reasonable default and hope it's enabled
		_cachedGeminiTextModel = preferred[0] || 'gemini-2.0-flash-exp';
		return _cachedGeminiTextModel;
	}
	throw new Error('No Gemini text models with generateContent available for this API key');
}

function isQuotaOrRateLimitError(err) {
	const message = (err && (err.message || err.toString())) || '';
	const status = err && (err.status || err.statusCode);
	const code = err && (err.code || err.error?.code);
	return (
		status === 429 ||
		code === 'insufficient_quota' ||
		code === 'rate_limit_exceeded' ||
		/insufficient quota/i.test(message) ||
		/exceeded your current quota/i.test(message) ||
		/rate limit/i.test(message)
	);
}

function isInvalidApiKeyError(err) {
	const message = (err && (err.message || err.toString())) || '';
	if (/API key not valid/i.test(message)) return true;
	const reason = err?.errorInfo?.reason || err?.reason || err?.error?.status;
	return reason === 'API_KEY_INVALID';
}

function buildQuotaError(providerName) {
	const e = new Error(`${providerName} quota reached. Either top up your plan or configure a fallback provider.`);
	// annotate with http status for route handlers
	e.status = 429;
	return e;
}

const PROVIDER = resolveProvider();

function getLanguageInstructions(language) {
	const instructions = {
		'english': 'Please respond in English. Be clear and concise in your responses.',
		'hindi': 'कृपया हिंदी (Hindi) में उत्तर दें। आपकी प्रतिक्रिया हिंदी में होनी चाहिए और विस्तृत होनी चाहिए। यदि उपयोगकर्ता अंग्रेजी या मराठी में प्रश्न पूछता है, तो प्रश्न को समझें और हिंदी में उत्तर दें।',
		'marathi': 'कृपया मराठी (Marathi) मध्ये उत्तर द्या। आपली प्रतिक्रिया मराठीत असावी आणि तपशीलवार असावी। जर वापरकर्ता इंग्रजी किंवा हिंदीमध्ये प्रश्न विचारतो, तर प्रश्न समजून घ्या आणि मराठीत उत्तर द्या।',
		'auto': 'Detect the language of the user\'s question automatically and respond in the same language. Support English, Hindi (हिंदी), and Marathi (मराठी). If the user types in Hindi, respond in Hindi. If they type in Marathi, respond in Marathi. If they type in English, respond in English.'
	};
	return instructions[language.toLowerCase()] || instructions['english'];
}

export async function embedTexts(texts) {
	// Try configured provider first
	if (PROVIDER === 'gemini') {
		const genai = getGemini();
		if (!genai) throw new Error('GEMINI_API_KEY is not set');
		try {
			const model = genai.getGenerativeModel({ model: 'text-embedding-004' });
			const results = [];
			for (const t of texts) {
				const r = await model.embedContent(t);
				results.push(r.embedding.values);
			}
			return results;
		} catch (err) {
			if (isInvalidApiKeyError(err)) { const e = new Error('Invalid GEMINI_API_KEY'); e.status = 401; throw e; }
			throw err;
		}
	}

	try {
		const client = getOpenAI();
		if (!client) {
			// If OpenAI key is not set but Gemini is, use Gemini transparently
			const genai = getGemini();
			if (genai) {
				const model = genai.getGenerativeModel({ model: 'text-embedding-004' });
				const results = [];
				for (const t of texts) {
					const r = await model.embedContent(t);
					results.push(r.embedding.values);
				}
				return results;
			}
			throw new Error('OPENAI_API_KEY is not set');
		}
		const res = await client.embeddings.create({
			model: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
			input: texts
		});
		return res.data.map(e => e.embedding);
	} catch (err) {
		// Fallback to Gemini if quota error and Gemini key present
		if (isQuotaOrRateLimitError(err)) {
			const genai = getGemini();
			if (genai) {
				const model = genai.getGenerativeModel({ model: 'text-embedding-004' });
				const results = [];
				for (const t of texts) {
					const r = await model.embedContent(t);
					results.push(r.embedding.values);
				}
				return results;
			}
			throw buildQuotaError('OpenAI');
		}
		throw err;
	}
}

export async function generateAnswer(systemPrompt, messages, language = 'english') {
	if (PROVIDER === 'gemini') {
		const genai = getGemini();
		if (!genai) throw new Error('GEMINI_API_KEY is not set');
		const modelName = await resolveGeminiTextModel();
		let model = genai.getGenerativeModel({ model: modelName });
		
		// Add language-specific instructions
		const languageInstructions = getLanguageInstructions(language);
		const enhancedSystemPrompt = `${systemPrompt}\n\n${languageInstructions}`;
		
		// Flatten OpenAI-style messages to a single prompt string
		const userMsg = messages.map(m => `${m.role}: ${m.content}`).join('\n');
		const prompt = `${enhancedSystemPrompt}\n\n${userMsg}`;
		try {
			const resp = await model.generateContent(prompt);
			const out = await resp.response;
			return out.text();
		} catch (err) {
			if (isInvalidApiKeyError(err)) { const e = new Error('Invalid GEMINI_API_KEY'); e.status = 401; throw e; }
			// If the chosen model is unavailable, retry using a small list of supported fallbacks
			const fallbacks = ['gemini-2.0-flash-exp'];
			for (const alt of fallbacks) {
				try {
					model = genai.getGenerativeModel({ model: alt });
					const r2 = await model.generateContent(prompt);
					const o2 = await r2.response;
					return o2.text();
				} catch (_) { /* try next */ }
			}
			throw err;
		}
	}

	try {
		const client = getOpenAI();
		const languageInstructions = getLanguageInstructions(language);
		
		if (!client) {
			const genai = getGemini();
			if (genai) {
				const modelName = await resolveGeminiTextModel();
				const model = genai.getGenerativeModel({ model: modelName });
				const userMsg = messages.map(m => `${m.role}: ${m.content}`).join('\n');
				const enhancedSystemPrompt = `${systemPrompt}\n\n${languageInstructions}`;
				const prompt = `${enhancedSystemPrompt}\n\n${userMsg}`;
				try {
					const resp = await model.generateContent(prompt);
					const out = await resp.response;
					return out.text();
				} catch (err) {
					if (isInvalidApiKeyError(err)) { const e = new Error('Invalid GEMINI_API_KEY'); e.status = 401; throw e; }
					throw err;
				}
			}
			throw new Error('OPENAI_API_KEY is not set');
		}
		// Add language-specific instructions for OpenAI
		const enhancedSystemPrompt = `${systemPrompt}\n\n${languageInstructions}`;
		
		const res = await client.chat.completions.create({
			model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
			messages: [{ role: 'system', content: enhancedSystemPrompt }, ...messages],
			temperature: 0.3
		});
		return res.choices[0].message.content;
	} catch (err) {
		if (isQuotaOrRateLimitError(err)) {
			const genai = getGemini();
			if (genai) {
				const modelName = await resolveGeminiTextModel();
				const model = genai.getGenerativeModel({ model: modelName });
				const languageInstructions = getLanguageInstructions(language);
				const userMsg = messages.map(m => `${m.role}: ${m.content}`).join('\n');
				const enhancedSystemPrompt = `${systemPrompt}\n\n${languageInstructions}`;
				const prompt = `${enhancedSystemPrompt}\n\n${userMsg}`;
				const resp = await model.generateContent(prompt);
				const out = await resp.response;
				return out.text();
			}
			throw buildQuotaError('OpenAI');
		}
		throw err;
	}
}
