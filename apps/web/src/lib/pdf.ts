import type { PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';

export const pdfLib = () => import('pdf-lib');

export async function loadPdf(bytes: Uint8Array, name = 'This file'): Promise<PDFDocument> {
	const { PDFDocument } = await pdfLib();
	try {
		return await PDFDocument.load(bytes, { updateMetadata: false });
	} catch (e) {
		const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
		if (/encrypt/i.test(msg)) throw new Error(`${name} is password-protected or encrypted. Remove the password in a PDF reader first, then try again.`);
		if (/header|parse|invalid|failed/i.test(msg)) throw new Error(`${name} doesn’t look like a PDF, or it is damaged.`);
		throw new Error(`${name} couldn’t be read: ${e instanceof Error ? e.message : String(e)}`);
	}
}

export async function savePdf(doc: PDFDocument): Promise<Blob> {
	const bytes = await doc.save({ useObjectStreams: true });
	return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

type Viewer = { lib: typeof import('pdfjs-dist/legacy/build/pdf.mjs'); worker: import('pdfjs-dist/legacy/build/pdf.mjs').PDFWorker };
let pdfjs: Promise<Viewer> | undefined;

async function viewer() {
	pdfjs ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')]).then(([lib, PdfWorker]) => ({
		lib,
		worker: lib.PDFWorker.create({ port: new PdfWorker.default() })
	}));
	return pdfjs;
}

export interface ThumbSource {
	doc: PDFDocumentProxy;
	close: () => void;
}

export async function openForThumbs(bytes: Uint8Array): Promise<ThumbSource> {
	const { lib, worker } = await viewer();
	const task = lib.getDocument({ data: bytes.slice(), enableXfa: false, worker });
	const doc = await task.promise;
	return { doc, close: () => void task.destroy() };
}

export async function renderThumb({ doc }: ThumbSource, pageNumber: number, width = 180): Promise<string> {
	const page = await doc.getPage(pageNumber);
	const base = page.getViewport({ scale: 1 });
	const scale = (width * Math.min(2, globalThis.devicePixelRatio || 1)) / base.width;
	const viewport = page.getViewport({ scale });
	const canvas = document.createElement('canvas');
	canvas.width = Math.ceil(viewport.width);
	canvas.height = Math.ceil(viewport.height);
	await page.render({ canvas, viewport }).promise;
	page.cleanup();
	const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
	if (!blob) throw new Error('Could not draw the page.');
	return URL.createObjectURL(blob);
}

export const pdfName = (name: string) => name.replace(/\.pdf$/i, '') || 'document';
