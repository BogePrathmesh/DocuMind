export function apiHeaders() {
	const token = typeof window !== 'undefined' ? localStorage.getItem('documind_token') : '';
	return {
		'Content-Type': 'application/json',
		...(token ? { Authorization: `Bearer ${token}` } : {})
	};
}

export const API_BASE = '/api';
