# DocuMind – AI-Powered Knowledge Insights SaaS

DocuMind is a full-stack SaaS that lets users upload documents (PDF, DOCX, TXT), ask natural language questions, and get AI-generated answers with citations, summaries, knowledge graphs, multilingual responses, and more.

## Features

- **Document Upload**: Support for PDF, DOCX, and TXT files
- **AI Chat**: Ask questions in natural language with file-based answers
- **Citations**: See which document sections were used for answers
- **Knowledge Graph**: Visualize document relationships
- **Multilingual**: Translate answers to different languages
- **Voice Input**: Ask questions using speech recognition
- **Export**: Download chat history as PDF
- **Workspaces**: Multi-user collaboration

## Tech Stack

- **Frontend**: Next.js 14, React, Tailwind CSS, TypeScript
- **Backend**: Node.js, Express.js, MongoDB
- **AI**: OpenAI API for chat and embeddings
- **File Processing**: pdf-parse-fixed, mammoth
- **Visualization**: react-force-graph-2d

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- OpenAI API key

### 1. Clone and Setup
```bash
git clone <your-repo>
cd DocuMind
```

### 2. Environment Setup
Copy the example environment file:
```bash
cp env.example .env
```

Edit `.env` with your values:
```env
# Backend
PORT=4000
MONGODB_URI=mongodb://localhost:27017/documind
JWT_SECRET=your-super-secret-jwt-key
UPLOAD_DIR=uploads

# OpenAI
OPENAI_API_KEY=your-openai-api-key-here
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Frontend
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
NEXT_PUBLIC_APP_NAME=DocuMind
```

### 3. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Run Development Servers
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

### 5. Access the Application
- Frontend: http://localhost:3000
- Backend API: http://localhost:4000/api
- Health Check: http://localhost:4000/api/health

## Usage

1. **Sign Up**: Create an account
2. **Upload Files**: Click "Upload" or "Attach" to add PDF/DOCX/TXT files
3. **Select Files**: Click file chips to constrain answers to specific documents
4. **Ask Questions**: Type questions and get AI-powered answers with citations
5. **Explore**: Use the knowledge graph, summarizer, and translation features

## API Endpoints

- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `POST /api/files/upload` - File upload
- `GET /api/files` - List files
- `POST /api/chat/ask` - Ask questions
- `GET /api/history/chats` - Chat history
- `GET /api/graph` - Knowledge graph
- `POST /api/summary/all` - Summarize documents
- `POST /api/translate` - Translate text

## Deployment

### Frontend (Vercel)
1. Connect your GitHub repo to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy

### Backend (Render/Railway)
1. Connect your GitHub repo
2. Set environment variables
3. Deploy

## Troubleshooting

### Common Issues

1. **"Failed to fetch" error**
   - Check if backend is running on correct port
   - Verify `NEXT_PUBLIC_API_BASE_URL` in frontend .env

2. **"Invalid token" error**
   - Clear browser storage and login again
   - Check JWT_SECRET is set

3. **MongoDB connection error**
   - Verify MONGODB_URI is correct
   - For Atlas: whitelist your IP address

4. **Upload fails**
   - Check file type (PDF/DOCX/TXT only)
   - Verify OpenAI API key is set
   - Check backend logs for errors

### Development Tips

- Use `npm run dev` for both frontend and backend
- Check browser DevTools Network tab for API errors
- Backend logs show detailed error information
- Test API endpoints with http://localhost:4000/api/health

## License

MIT