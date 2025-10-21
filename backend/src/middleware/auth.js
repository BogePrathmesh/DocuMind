import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
	const header = req.headers.authorization || '';
	const token = header.startsWith('Bearer ') ? header.slice(7) : null;
	if (!token) return res.status(401).json({ error: 'Unauthorized' });
	if (!process.env.JWT_SECRET) {
		console.error('JWT_SECRET is not set in environment variables');
		return res.status(500).json({ error: 'Server configuration error' });
	}
	try {
		const payload = jwt.verify(token, process.env.JWT_SECRET);
		req.user = payload; // { userId, role }
		return next();
	} catch (e) {
		console.error('JWT verification failed:', e.message);
		return res.status(401).json({ error: 'Invalid token' });
	}
}

export function requireRole(roles) {
	return (req, res, next) => {
		if (!req.user || !roles.includes(req.user.role)) {
			return res.status(403).json({ error: 'Forbidden' });
		}
		return next();
	};
}

