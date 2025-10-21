import dotenv from 'dotenv';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import authRouter from './routes/auth.js';
import fileRouter from './routes/files.js';
import chatRouter from './routes/chat.js';
import graphRouter from './routes/graph.js';
import alertsRouter from './routes/alerts.js';
import historyRouter from './routes/history.js';
import summaryRouter from './routes/summary.js';
import translateRouter from './routes/translate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from backend/.env, then fallback to repo root .env
dotenv.config();
if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
	const rootEnv = path.resolve(__dirname, '../../.env');
	dotenv.config({ path: rootEnv });
}

const app = express();
const PORT = process.env.PORT || 4000;

// Database
mongoose.set('strictQuery', true);
if (!process.env.MONGODB_URI) {
	console.error('MONGODB_URI is not set. Please create .env at project root or backend/.env');
	process.exit(1);
}
mongoose
	.connect(process.env.MONGODB_URI, { dbName: 'documind' })
	.then(() => console.log('MongoDB connected'))
	.catch((err) => {
		console.error('MongoDB connection error', err);
		process.exit(1);
	});

// Middleware
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
app.use(limiter);

// Static uploads
const uploadDir = path.join(process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads', express.static(uploadDir));

// Routes
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'documind-api' }));
app.use('/api/auth', authRouter);
app.use('/api/files', fileRouter);
app.use('/api/chat', chatRouter);
app.use('/api/graph', graphRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/history', historyRouter);
app.use('/api/summary', summaryRouter);
app.use('/api/translate', translateRouter);

app.use((err, req, res, next) => {
	console.error(err);
	return res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

app.listen(PORT, () => {
	console.log(`DocuMind API running on http://localhost:${PORT}`);
});
