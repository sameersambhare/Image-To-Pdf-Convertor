# Image ➜ PDF Converter

Run a small Node server to store images to `images/` and generated PDFs to `pdf/`, and auto-download the converted file.

## Setup

1. Install Node.js 18+.
2. In a terminal:

```bash
cd "IMG Convertor"
npm install
npm start
```

Open `http://localhost:3000` and use the UI.

## Notes

- Uploaded images are saved in `images/`.
- PDFs are created in `pdf/`.
- If multiple images are uploaded, a ZIP of PDFs is downloaded; otherwise a single PDF.


