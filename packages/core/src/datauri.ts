import { base64ToBytes, bytesToBase64 } from './encoding.js';
import { sniff, type ImageFormat } from './image.js';

export type ImageKind = ImageFormat | 'svg';

export const imageMime: Record<ImageKind, string> = {
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif',
	avif: 'image/avif',
	heic: 'image/heic',
	ico: 'image/x-icon',
	bmp: 'image/bmp',
	tiff: 'image/tiff',
	svg: 'image/svg+xml'
};

export const imageExt: Record<ImageKind, string> = {
	jpeg: 'jpg',
	png: 'png',
	webp: 'webp',
	gif: 'gif',
	avif: 'avif',
	heic: 'heic',
	ico: 'ico',
	bmp: 'bmp',
	tiff: 'tif',
	svg: 'svg'
};

export function detectImage(bytes: Uint8Array): ImageKind | null {
	const kind = sniff(bytes);
	if (kind) return kind;
	let head = new TextDecoder().decode(bytes.subarray(0, 1024)).replace(/^\uFEFF/, '').trimStart();
	while (/^<(\?xml|!--|!DOCTYPE)/i.test(head)) {
		const end = head.startsWith('<!--') ? head.indexOf('-->') + 3 : head.indexOf('>') + 1;
		if (end <= 0) break;
		head = head.slice(end).trimStart();
	}
	return /^<svg[\s>]/i.test(head) ? 'svg' : null;
}

export function toDataUri(bytes: Uint8Array, mime: string): string {
	return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

export function svgToDataUri(svg: string): string {
	let s = svg.trim().replace(/\s+/g, ' ');
	if (!s.includes("'")) s = s.replace(/"/g, "'");
	return 'data:image/svg+xml,' + s.replace(/[%#<>?[\\\]^`{|}"\u{0}-\u{1f}\u{7f}-\u{10ffff}]/gu, (c) => encodeURIComponent(c));
}

export interface DecodedData {
	bytes: Uint8Array<ArrayBuffer>;
	declared: string | null;
	kind: ImageKind | null;
}

export function unwrapDataInput(input: string): string {
	let s = input.trim();
	const url = /^url\(\s*(.*?)\s*\)\s*;?$/is.exec(s);
	if (url) s = url[1];
	const attr = /^(?:src|href)\s*=\s*(.*)$/is.exec(s);
	if (attr) s = attr[1].trim();
	if (s.length > 1 && (s[0] === '"' || s[0] === "'") && s.at(-1) === s[0]) s = s.slice(1, -1).trim();
	return s;
}

export function decodeDataInput(input: string): DecodedData {
	const s = unwrapDataInput(input);
	if (!s) throw new Error('Paste a data URI or a Base64 string.');
	let bytes: Uint8Array<ArrayBuffer>;
	let declared: string | null = null;
	if (/^data:/i.test(s)) {
		const comma = s.indexOf(',');
		if (comma < 0) throw new Error('This data URI has no comma, so there is no data after the header.');
		const params = s.slice(5, comma).split(';').map((p) => p.trim());
		declared = params[0] ? params[0].toLowerCase() : null;
		const payload = s.slice(comma + 1);
		if (params.slice(1).some((p) => p.toLowerCase() === 'base64')) {
			bytes = base64ToBytes(payload);
		} else {
			let text: string;
			try {
				text = decodeURIComponent(payload);
			} catch {
				throw new Error('This data URI contains a broken percent escape.');
			}
			bytes = new TextEncoder().encode(text);
		}
	} else {
		bytes = base64ToBytes(s);
	}
	if (!bytes.length) throw new Error('There is no data to decode.');
	return { bytes, declared, kind: detectImage(bytes) };
}
