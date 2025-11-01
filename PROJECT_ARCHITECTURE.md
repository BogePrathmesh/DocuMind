# DocuMind - Project Architecture & Technical Documentation

## 📋 Table of Contents
1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Architecture Flow](#architecture-flow)
4. [File Storage System](#file-storage-system)
5. [File Processing Pipeline](#file-processing-pipeline)
6. [Data Models](#data-models)
7. [API Endpoints](#api-endpoints)

---

## 🎯 Overview

**DocuMind** is an AI-powered document processing SaaS platform that enables users to:
- Upload documents (PDF, DOCX, TXT, Images)
- Extract and process text content automatically
- Ask natural language questions about documents
- Get AI-powered answers with citations
- Visualize document relationships via knowledge graphs
- Support multilingual interactions (English, Hindi, Marathi)

---

## 🛠 Tech Stack

### **Frontend**
- **Framework**: Next.js 14 (React-based)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Libraries**:
  - `framer-motion` - Animations
  - `react-force-graph-2d` - Knowledge graph visualization
  - `jspdf` - PDF export functionality
  - `jwt-decode` - JWT token decoding

### **Backend**
- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js
- **Database**: MongoDB (via Mongoose)
- **Authentication**: JWT (jsonwebtoken)
- **File Upload**: Multer
- **Security**: Helmet, CORS, Rate Limiting

### **AI & Processing**
- **AI Providers**:
  - OpenAI API (GPT models)
  - Google Gemini API (alternative)
- **Embeddings**: OpenAI `text-embedding-3-small`
- **File Processing**:
  - `pdf-parse-fixed` - PDF text extraction
  - `mammoth` - DOCX parsing
  - `tesseract.js` - OCR for images/scanned PDFs
  - `puppeteer` - Browser automation for PDF rendering
  - `sharp` - Image optimization
  - `pdfjs-dist` - PDF.js for PDF rendering

### **DevOps**
- **Development**: Nodemon (auto-restart)
- **Version Control**: Git
- **Package Manager**: npm

---

## 🔄 Architecture Flow

### **System Flow Diagram**

```
User → Frontend (Next.js) → Backend API (Express) → MongoDB
                                      ↓
                              File Storage (Local Disk)
                                      ↓
                              AI Services (OpenAI/Gemini)
```

### **Request Flow**

1. **User Authentication**
   ```
   POST /api/auth/login
   → Validates credentials
   → Returns JWT token
   → Frontend stores token in localStorage
   ```

2. **File Upload**
   ```
   POST /api/files/upload
   → Validates file type
   → Saves file to disk
   → Extracts text content
   → Creates embeddings
   → Stores metadata in MongoDB
   ```

3. **Question & Answer**
   ```
   POST /api/chat/ask
   → Detects question language
   → Translates to English (if needed)
   → Searches relevant chunks (vector similarity)
   → Generates answer using AI
   → Translates answer back (if needed)
   → Returns answer with citations
   ```

---

## 💾 File Storage System

### **Storage Location**
- **Default Directory**: `backend/uploads/`
- **Configurable**: Set `UPLOAD_DIR` in `.env`
- **Static Serving**: Files served at `/uploads/:filename`

### **File Naming Convention**
```javascript
// Format: {timestamp}-{randomString}.{extension}
// Example: 1704067200000-a1b2c3d4e5.pdf

const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
```

### **Storage Structure**

```
backend/
├── uploads/                    # Main upload directory
│   ├── 1704067200000-abc.pdf  # Uploaded files
│   ├── 1704067300000-xyz.docx
│   └── 1704067400000-img.jpg
└── src/
    └── routes/
        └── files.js            # File handling logic
```

### **File Metadata Storage (MongoDB)**

```javascript
{
  workspaceId: ObjectId,      // Workspace reference
  userId: ObjectId,            // Owner reference
  originalName: String,       // Original filename
  mimeType: String,           // File MIME type
  sizeBytes: Number,          // File size in bytes
  storagePath: String,        // Physical file path
  extractedText: String,      // Extracted text content
  createdAt: Date,            // Upload timestamp
  updatedAt: Date             // Last update timestamp
}
```

### **File Access**
- **Direct Access**: `http://localhost:4000/uploads/{filename}`
- **API Access**: `GET /api/files/{fileId}`

---

## ⚙️ File Processing Pipeline

### **Complete Processing Flow**

```
1. File Upload
   ↓
2. File Validation
   ├─ Check file type (PDF, DOCX, TXT, Images)
   ├─ Check file size limits
   └─ Validate MIME type
   ↓
3. Save to Disk
   ├─ Generate unique filename
   ├─ Save to uploads/ directory
   └─ Store physical path
   ↓
4. Text Extraction
   ├─ PDF Files
   │  ├─ Try standard text extraction (pdf-parse)
   │  ├─ Check if scanned (minimal text)
   │  └─ If scanned → OCR with Puppeteer + Tesseract
   ├─ DOCX Files
   │  └─ Extract using mammoth
   ├─ TXT Files
   │  └─ Read directly
   └─ Image Files
      ├─ Optimize with sharp
      └─ OCR with Tesseract.js
   ↓
5. Text Processing
   ├─ Split into paragraphs
   ├─ Build chunks (max 1200 chars)
   └─ Create embeddings (vector representations)
   ↓
6. Storage
   ├─ Save file metadata to MongoDB
   ├─ Save text chunks to MongoDB
   └─ Store embeddings for similarity search
   ↓
7. Ready for Querying
```

### **Detailed Processing Steps**

#### **Step 1: File Type Detection**
```javascript
// Supported formats
const SUPPORTED_EXTENSIONS = [
  '.pdf', '.docx', '.doc', '.txt',
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'
];
```

#### **Step 2: PDF Processing (Most Complex)**

**Regular PDF** (has text):
```javascript
pdf-parse → Extract text → Done (instant)
```

**Scanned PDF** (no text):
```javascript
1. Detect minimal text (< 50 chars/page)
2. Launch Puppeteer (headless browser)
3. Render PDF pages using PDF.js
4. Take screenshots of each page
5. Optimize images (grayscale, sharpen, resize)
6. Perform OCR with Tesseract.js
7. Extract text from images
8. Combine all pages → Return text
```

#### **Step 3: Text Chunking**
```javascript
// Split text into manageable chunks
1. Split by paragraphs (double newline)
2. Combine paragraphs into chunks (max 1200 chars)
3. Maintain paragraph indices for citations
```

#### **Step 4: Embedding Generation**
```javascript
// Convert text chunks to vectors
1. Send chunks to OpenAI embedding API
2. Get 1536-dimensional vectors
3. Store vectors in MongoDB
4. Use for semantic similarity search
```

#### **Step 5: Chunk Storage**
```javascript
// Each chunk stored as:
{
  fileId: ObjectId,           // Reference to file
  text: String,               // Chunk text
  paragraphIndex: Number,     // Paragraph number
  embedding: [Number]         // 1536-dim vector
}
```

---

## 📊 Data Models

### **File Model**
```javascript
{
  workspaceId: ObjectId,      // Which workspace owns this
  userId: ObjectId,            // Who uploaded it
  originalName: String,        // "document.pdf"
  mimeType: String,            // "application/pdf"
  sizeBytes: Number,           // 1024000
  storagePath: String,         // "uploads/1704067200000-abc.pdf"
  extractedText: String,       // Full extracted text
  createdAt: Date,
  updatedAt: Date
}
```

### **Chunk Model**
```javascript
{
  fileId: ObjectId,            // Reference to File
  text: String,                // Chunk content
  paragraphIndex: Number,      // Which paragraph
  embedding: [Number]          // Vector embedding (1536 dims)
}
```

### **Chat Model**
```javascript
{
  workspaceId: ObjectId,
  fileId: ObjectId,            // Optional file context
  userId: ObjectId,
  messages: [{
    role: 'user' | 'assistant',
    content: String,
    timestamp: Date,
    citations: [ObjectId]      // References to chunks
  }]
}
```

### **Workspace Model**
```javascript
{
  name: String,
  members: [ObjectId],         // User IDs
  createdAt: Date
}
```

### **User Model**
```javascript
{
  email: String,
  password: String,            // Hashed with bcrypt
  name: String
}
```

---

## 🔌 API Endpoints

### **Authentication**
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### **Files**
- `POST /api/files/upload` - Upload file (multipart/form-data)
- `POST /api/files/upload-url` - Upload from URL
- `GET /api/files` - List user's files
- `GET /api/files/:id` - Get file details
- `DELETE /api/files/:id` - Delete file

### **Chat**
- `POST /api/chat/ask` - Ask question about documents
  ```json
  {
    "workspaceId": "...",
    "question": "What is this document about?",
    "selectedFileIds": ["..."],
    "language": "auto"
  }
  ```

### **History**
- `GET /api/history/chats` - Get chat history
- `GET /api/history/chat/:chatId` - Get specific chat

### **Graph**
- `GET /api/graph` - Get knowledge graph data

### **Summary**
- `POST /api/summary/all` - Summarize all documents
- `POST /api/summary/file/:id` - Summarize specific file

### **Translate**
- `POST /api/translate` - Translate text

---

## 🔍 Key Processing Features

### **1. Multilingual Support**
- **Language Detection**: Uses `franc` library
- **Translation**: Google Translate API (fallback to AI)
- **Flow**: 
  ```
  User Question (Marathi/Hindi) 
    → Translate to English 
    → Search chunks 
    → Generate answer 
    → Translate back to original language
  ```

### **2. OCR Processing**
- **For Images**: Direct Tesseract.js OCR
- **For Scanned PDFs**: 
  - Puppeteer renders PDF → Screenshots → OCR
  - Supports English, Hindi, Marathi

### **3. Vector Search (RAG)**
- Uses cosine similarity on embeddings
- Returns top 6 most relevant chunks
- Provides citations for answers

### **4. Smart Processing**
- **Fast Path**: If PDF has text → Skip OCR
- **Optimized**: Only process 1-3 pages for scanned PDFs initially
- **Timeout Management**: Prevents hanging (15-60s timeouts)

---

## 📁 Project Structure

```
DocuMind/
├── backend/
│   ├── src/
│   │   ├── models/          # MongoDB schemas
│   │   │   ├── User.js
│   │   │   ├── File.js
│   │   │   ├── Chunk.js
│   │   │   ├── Chat.js
│   │   │   └── Workspace.js
│   │   ├── routes/          # API endpoints
│   │   │   ├── auth.js
│   │   │   ├── files.js     # File upload & processing
│   │   │   ├── chat.js      # Q&A handling
│   │   │   ├── graph.js
│   │   │   ├── history.js
│   │   │   ├── summary.js
│   │   │   └── translate.js
│   │   ├── services/        # Business logic
│   │   │   ├── ai.js        # OpenAI/Gemini integration
│   │   │   ├── chunking.js  # Text chunking
│   │   │   ├── languageDetection.js
│   │   │   └── translation.js
│   │   ├── middleware/
│   │   │   └── auth.js      # JWT authentication
│   │   └── server.js        # Express app setup
│   ├── uploads/             # File storage directory
│   └── package.json
├── frontend/
│   ├── app/                  # Next.js app directory
│   │   ├── page.tsx         # Homepage
│   │   ├── login/
│   │   ├── signup/
│   │   ├── dashboard/       # Main dashboard
│   │   └── document/[id]/   # Document viewer
│   ├── components/
│   │   ├── NavBar.tsx
│   │   └── api.ts           # API client
│   └── package.json
└── README.md
```

---

## 🚀 Environment Variables

```env
# Backend
PORT=4000
MONGODB_URI=mongodb://localhost:27017/documind
JWT_SECRET=your-secret-key
UPLOAD_DIR=uploads

# AI Providers
PROVIDER=openai                    # or "gemini"
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Alternative: Gemini
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.0-flash-exp

# Translation (Optional)
GOOGLE_TRANSLATE_API_KEY=...

# Frontend
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
NEXT_PUBLIC_APP_NAME=DocuMind
```

---

## 🔐 Security Features

1. **Authentication**: JWT tokens with expiration
2. **Password Hashing**: bcrypt (salt rounds: 10)
3. **Rate Limiting**: 120 requests/minute
4. **Helmet**: Security headers
5. **CORS**: Configured for API access
6. **File Validation**: Type and size checks
7. **Workspace Isolation**: Users only see their own files

---

## 📈 Performance Optimizations

1. **Fast Text Extraction**: Skips OCR if PDF has text
2. **Limited OCR Pages**: Processes 1-3 pages initially
3. **Timeout Management**: Prevents hanging operations
4. **Image Optimization**: Resizes large images before OCR
5. **Efficient Chunking**: Max 1200 chars per chunk
6. **Caching**: Gemini model resolution cached

---

## 🐛 Error Handling

- **Graceful Degradation**: Falls back to PDF parsing if OCR fails
- **Upload Success**: Files upload even if processing fails
- **Empty Text Handling**: Allows uploads with empty extracted text
- **Timeout Recovery**: Uses fallback text on timeout
- **Error Logging**: Comprehensive console logging

---

This architecture provides a robust, scalable solution for document processing and AI-powered question answering!


