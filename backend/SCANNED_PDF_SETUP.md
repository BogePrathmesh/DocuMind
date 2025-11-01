# Scanned PDF OCR Setup Guide

## Quick Start - Easiest Method (Recommended)

**Convert PDF to Images and Upload:**
1. Go to https://tools.pdf24.org/en/pdf-to-jpg
2. Upload your scanned PDF
3. Download the converted images (JPG/PNG)
4. Upload the images directly to DocuMind
5. System will automatically perform OCR!

This method works immediately without any installation.

---

## Automatic PDF Processing Setup

For automatic scanned PDF processing (no manual conversion needed):

### Windows Setup:

1. **Install GraphicsMagick:**
   - Download: https://sourceforge.net/projects/graphicsmagick/files/graphicsmagick-binaries/
   - Choose the latest Windows binary version
   - Run the installer
   - **IMPORTANT:** Make sure to check "Add GraphicsMagick to PATH" during installation
   - Or manually add `C:\Program Files\GraphicsMagick-1.3.x\` to your system PATH

2. **Verify Installation:**
   ```bash
   gm version
   ```
   Should show GraphicsMagick version

3. **Install Node Dependencies:**
   ```bash
   cd backend
   npm install
   ```

4. **Restart Your Server:**
   ```bash
   npm run dev
   ```

5. **Test:** Upload a scanned PDF - it should work!

### Alternative: ImageMagick

If GraphicsMagick doesn't work, try ImageMagick:
1. Download: https://imagemagick.org/script/download.php#windows
2. Install and add to PATH
3. Restart server

---

## How It Works

1. System detects scanned PDF (minimal text extracted)
2. Converts each PDF page to high-resolution PNG image (300 DPI)
3. Runs OCR on each page (supports English, Hindi, Marathi)
4. Combines extracted text from all pages
5. Indexes text for search and chat

---

## Troubleshooting

### "GraphicsMagick not found"
- Make sure GraphicsMagick is installed
- Verify it's in your system PATH
- Restart your terminal/server after installation

### "No text extracted"
- PDF quality might be too low
- Try converting PDF to higher quality images manually
- Check if PDF pages are actually scanned (not searchable text)

### Performance
- Processing time: ~10-30 seconds per page
- First 20 pages are processed automatically
- Large PDFs may take several minutes

---

## Features

✅ Automatic detection of scanned PDFs
✅ Multi-language OCR (English, Hindi, Marathi)
✅ High-quality image conversion (300 DPI)
✅ Page-by-page processing
✅ Automatic cleanup of temp files
✅ Handles handwritten documents
