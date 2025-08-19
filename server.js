'use strict';

const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { PDFDocument } = require('pdf-lib');
const archiver = require('archiver');

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT_DIR = __dirname;
const IMAGES_DIR = path.join(ROOT_DIR, 'images');
const PDF_DIR = path.join(ROOT_DIR, 'pdf');

for (const dir of [IMAGES_DIR, PDF_DIR]) {
	if (!fs.existsSync(dir)) {
		fs.mkdirSync(dir, { recursive: true });
	}
}

function toSafeBaseName(filename) {
	const base = path.parse(filename).name;
	return base.replace(/[^a-zA-Z0-9-_\.\s]/g, '_').trim() || 'file';
}

function uniqueName(dir, originalName) {
	const ext = path.extname(originalName);
	const safeBase = toSafeBaseName(originalName);
	let candidate = safeBase + ext;
	let counter = 1;
	while (fs.existsSync(path.join(dir, candidate))) {
		candidate = `${safeBase} (${counter++})${ext}`;
	}
	return candidate;
}

const storage = multer.diskStorage({
	destination: function (req, file, cb) {
		cb(null, IMAGES_DIR);
	},
	filename: function (req, file, cb) {
		try {
			const filename = uniqueName(IMAGES_DIR, file.originalname);
			cb(null, filename);
		} catch (e) {
			cb(e);
		}
	}
});

const upload = multer({
	storage,
	fileFilter: (req, file, cb) => {
		if (file.mimetype && file.mimetype.startsWith('image/')) cb(null, true);
		else cb(new Error('Only image files are allowed'));
	},
	limits: { fileSize: 30 * 1024 * 1024, files: 50 } // 30MB each, up to 50 files
});

app.use(express.static(ROOT_DIR));

async function convertImageToPdf(imagePath, outputPdfPath) {
	const imgBytes = await fsp.readFile(imagePath);
	const pdfDoc = await PDFDocument.create();
	let embeddedImage;
	if (/[.]png$/i.test(imagePath)) {
		embeddedImage = await pdfDoc.embedPng(imgBytes);
	} else {
		embeddedImage = await pdfDoc.embedJpg(imgBytes);
	}
	const width = embeddedImage.width || embeddedImage.bitmap?.width || 595;
	const height = embeddedImage.height || embeddedImage.bitmap?.height || 842;
	const page = pdfDoc.addPage([width, height]);
	page.drawImage(embeddedImage, { x: 0, y: 0, width, height });
	const pdfBytes = await pdfDoc.save();
	await fsp.writeFile(outputPdfPath, pdfBytes);
	return outputPdfPath;
}

app.post('/convert', upload.array('images'), async (req, res) => {
	try {
		const files = req.files || [];
		if (files.length === 0) {
			return res.status(400).json({ error: 'No images uploaded' });
		}

		const converted = [];
		for (const file of files) {
			const base = toSafeBaseName(file.filename);
			const pdfOut = uniqueName(PDF_DIR, base + '.pdf');
			const pdfPath = path.join(PDF_DIR, pdfOut);
			await convertImageToPdf(file.path, pdfPath);
			converted.push({ name: pdfOut, path: pdfPath });
		}

		if (converted.length === 1) {
			const single = converted[0];
			res.setHeader('Content-Type', 'application/pdf');
			res.setHeader('Content-Disposition', `attachment; filename="${single.name}"`);
			return fs.createReadStream(single.path).pipe(res);
		} else {
			res.setHeader('Content-Type', 'application/zip');
			res.setHeader('Content-Disposition', 'attachment; filename="converted_pdfs.zip"');
			const archive = archiver('zip', { zlib: { level: 9 } });
			archive.on('error', (err) => {
				res.statusCode = 500;
				res.end(String(err));
			});
			archive.pipe(res);
			for (const item of converted) {
				archive.file(item.path, { name: item.name });
			}
			archive.finalize();
		}
	} catch (err) {
		console.error(err);
		res.status(500).json({ error: 'Conversion failed' });
	}
});

app.listen(PORT, () => {
	console.log(`Server running at http://localhost:${PORT}`);
});


