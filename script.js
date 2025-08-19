(function () {
	'use strict';

	const fileInput = document.getElementById('fileInput');
	const convertBtn = document.getElementById('convertBtn');
	const clearBtn = document.getElementById('clearBtn');
	const previewGrid = document.getElementById('previewGrid');
	const messageEl = document.getElementById('message');
	const countText = document.getElementById('countText');

	/** @type {File[]} */
	let selectedFiles = [];

	function setMessage(text, isError = false) {
		messageEl.textContent = text || '';
		messageEl.classList.toggle('error', Boolean(isError));
	}

	function updateButtons() {
		const hasFiles = selectedFiles.length > 0;
		convertBtn.disabled = !hasFiles;
		clearBtn.disabled = !hasFiles;
		countText.textContent = hasFiles ? `${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''} selected` : '';
	}

	function reset() {
		selectedFiles = [];
		previewGrid.innerHTML = '';
		fileInput.value = '';
		setMessage('');
		updateButtons();
	}

	function createThumb(file, dataUrl) {
		const card = document.createElement('div');
		card.className = 'thumb';

		const img = document.createElement('img');
		img.alt = file.name;
		img.src = dataUrl;

		const meta = document.createElement('div');
		meta.className = 'meta';
		meta.textContent = file.name;

		card.appendChild(img);
		card.appendChild(meta);
		return card;
	}

	async function fileToDataURL(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = reject;
			reader.readAsDataURL(file);
		});
	}

	async function handleFiles(files) {
		setMessage('');
		const images = Array.from(files).filter(f => f.type.startsWith('image/'));
		if (images.length === 0) {
			setMessage('Please select image files (PNG, JPG, etc.)', true);
			return;
		}
		selectedFiles = images;
		previewGrid.innerHTML = '';
		const dataUrls = await Promise.all(images.map(fileToDataURL));
		for (let i = 0; i < images.length; i++) {
			previewGrid.appendChild(createThumb(images[i], dataUrls[i]));
		}
		updateButtons();
	}

	fileInput.addEventListener('change', (e) => {
		const files = e.target.files || [];
		handleFiles(files);
	});

	clearBtn.addEventListener('click', () => {
		reset();
	});

	function getFilenameFromDisposition(disposition) {
		if (!disposition) return null;
		const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
		return decodeURIComponent(match?.[1] || match?.[2] || 'download');
	}

	convertBtn.addEventListener('click', async () => {
		if (selectedFiles.length === 0) return;
		convertBtn.disabled = true;
		clearBtn.disabled = true;
		setMessage('Uploading and converting, please wait...');
		try {
			const form = new FormData();
			for (const file of selectedFiles) {
				form.append('images', file, file.name);
			}
			const response = await fetch('/convert', {
				method: 'POST',
				body: form
			});
			if (!response.ok) throw new Error('Server error');
			const blob = await response.blob();
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			const cd = response.headers.get('Content-Disposition');
			const filename = getFilenameFromDisposition(cd) || (blob.type === 'application/zip' ? 'converted_pdfs.zip' : 'converted.pdf');
			a.href = url;
			a.download = filename;
			document.body.appendChild(a);
			a.click();
			document.body.removeChild(a);
			URL.revokeObjectURL(url);
			setMessage('Download started. Originals saved in images/, PDFs saved in pdf/.');
		} catch (e) {
			console.error(e);
			setMessage('Conversion failed. Please try again.', true);
		} finally {
			convertBtn.disabled = false;
			clearBtn.disabled = false;
		}
	});

	// Initialize
	updateButtons();
})();


