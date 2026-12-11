import { unzlibSync, zlibSync } from 'fflate';
import { crc32 } from './generate.js';

export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | 'heic' | 'ico' | 'bmp' | 'tiff';

export const formatLabel: Record<ImageFormat, string> = {
	jpeg: 'JPEG',
	png: 'PNG',
	webp: 'WebP',
	gif: 'GIF',
	avif: 'AVIF',
	heic: 'HEIC',
	ico: 'ICO',
	bmp: 'BMP',
	tiff: 'TIFF'
};

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));
const startsWith = (b: Uint8Array, at: number, s: string) => b.length >= at + s.length && ascii(b, at, s.length) === s;
const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u16le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const s32le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) {
		out.set(p, o);
		o += p.length;
	}
	return out;
}
const bytesOf = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

export function sniff(b: Uint8Array): ImageFormat | null {
	if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
	if (startsWith(b, 0, '\x89PNG\r\n\x1a\n')) return 'png';
	if (startsWith(b, 0, 'GIF8')) return 'gif';
	if (startsWith(b, 0, 'RIFF') && startsWith(b, 8, 'WEBP')) return 'webp';
	if (startsWith(b, 0, 'BM') && b.length > 26) return 'bmp';
	if (b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0 && b.length >= 6 && u16le(b, 4) > 0) return 'ico';
	if (startsWith(b, 0, 'II*\0') || startsWith(b, 0, 'MM\0*')) return 'tiff';
	if (startsWith(b, 4, 'ftyp')) {
		const size = Math.min(u32be(b, 0), b.length);
		const brands: string[] = [ascii(b, 8, 4)];
		for (let o = 16; o + 4 <= size; o += 4) brands.push(ascii(b, o, 4));
		if (brands.some((x) => x === 'avif' || x === 'avis')) return 'avif';
		if (brands.some((x) => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'].includes(x))) return 'heic';
	}
	return null;
}

const typeSize = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];

function tiffIfd(t: Uint8Array, offset: number) {
	const le = t[0] === 0x49;
	const r16 = (o: number) => (le ? u16le(t, o) : u16be(t, o));
	const r32 = (o: number) => (le ? u32le(t, o) : u32be(t, o));
	if (offset + 2 > t.length) throw new Error('EXIF directory points outside the block');
	const n = r16(offset);
	if (offset + 2 + n * 12 > t.length) throw new Error('EXIF directory runs past the end of the block');
	const entries = [];
	for (let i = 0; i < n; i++) {
		const at = offset + 2 + i * 12;
		const type = r16(at + 2);
		const count = r32(at + 4);
		const size = (typeSize[type] ?? 1) * count;
		entries.push({ at, tag: r16(at), type, count, size, valueAt: size > 4 ? r32(at + 8) : at + 8 });
	}
	return { n, entries, r16, r32, le };
}

function tiffRoot(t: Uint8Array) {
	if (!(startsWith(t, 0, 'II*\0') || startsWith(t, 0, 'MM\0*'))) throw new Error('Not a TIFF/EXIF block');
	const le = t[0] === 0x49;
	return le ? u32le(t, 4) : u32be(t, 4);
}

export function exifOrientation(tiff: Uint8Array | null): number {
	if (!tiff) return 1;
	try {
		const ifd = tiffIfd(tiff, tiffRoot(tiff));
		const e = ifd.entries.find((x) => x.tag === 0x0112 && x.type === 3);
		const o = e ? ifd.r16(e.valueAt) : 1;
		return o >= 1 && o <= 8 ? o : 1;
	} catch {
		return 1;
	}
}

export function exifHasGps(tiff: Uint8Array | null): boolean {
	if (!tiff) return false;
	try {
		const ifd = tiffIfd(tiff, tiffRoot(tiff));
		const ptr = ifd.entries.find((x) => x.tag === 0x8825);
		return !!ptr && tiffIfd(tiff, ifd.r32(ptr.valueAt)).n > 0;
	} catch {
		return false;
	}
}

export function scrubGps(tiff: Uint8Array): Uint8Array {
	const t = tiff.slice();
	const ifd = tiffIfd(t, tiffRoot(t));
	const ptr = ifd.entries.find((x) => x.tag === 0x8825);
	if (!ptr) return t;
	const gpsAt = ifd.r32(ptr.valueAt);
	const gps = tiffIfd(t, gpsAt);
	for (const e of gps.entries) {
		if (e.size > 4 && e.valueAt + e.size <= t.length) t.fill(0, e.valueAt, e.valueAt + e.size);
	}
	t.fill(0, gpsAt, gpsAt + 2 + gps.n * 12 + 4 > t.length ? t.length : gpsAt + 2 + gps.n * 12 + 4);
	return t;
}

export function exifWithOrientation(tiff: Uint8Array, orientation: number): Uint8Array {
	const t = tiff.slice();
	try {
		const ifd = tiffIfd(t, tiffRoot(t));
		const e = ifd.entries.find((x) => x.tag === 0x0112 && x.type === 3);
		if (e) {
			if (ifd.le) t.set([orientation & 0xff, orientation >> 8], e.valueAt);
			else t.set([orientation >> 8, orientation & 0xff], e.valueAt);
		}
	} catch {
	}
	return t;
}

export function orientationOnlyExif(orientation: number): Uint8Array {
	const t = new Uint8Array(26);
	t.set(bytesOf('II*\0'));
	t.set([8, 0, 0, 0], 4);
	t.set([1, 0], 8);
	t.set([0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0], 10);
	return t;
}

export type MetaKind = 'EXIF' | 'XMP' | 'ICC' | 'IPTC' | 'Comment' | 'Text' | 'Timestamp' | 'MPF' | 'Trailer' | 'Other';

export interface MetaItem {
	kind: MetaKind;
	label: string;
	size: number;
}

export interface MetaReport {
	format: ImageFormat;
	items: MetaItem[];
	exif: Uint8Array | null;
	icc: Uint8Array | null;
	orientation: number;
	hasGps: boolean;
	editable: boolean;
}

export interface StripOptions {
	keepIcc?: boolean;
	keepOrientation?: boolean;
	gpsOnly?: boolean;
}

export interface StripResult {
	bytes: Uint8Array<ArrayBuffer>;
	removed: MetaItem[];
}

interface JpegSegment {
	marker: number;
	start: number;
	end: number;
	data: number;
}

const XMP_NS = 'http://ns.adobe.com/xap/1.0/\0';
const XMP_EXT = 'http://ns.adobe.com/xmp/extension/\0';

export function jpegSegments(b: Uint8Array): { segments: JpegSegment[]; eoi: number } {
	if (!(b[0] === 0xff && b[1] === 0xd8)) throw new Error('Not a JPEG file');
	const segments: JpegSegment[] = [];
	let o = 2;
	while (o < b.length) {
		if (b[o] !== 0xff) throw new Error(`Damaged JPEG: expected a marker at byte ${o}`);
		while (b[o] === 0xff && o < b.length) o++;
		const marker = b[o];
		const start = o - 1;
		o++;
		if (marker === 0xd9) return { segments, eoi: o };
		if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;
		if (o + 2 > b.length) break;
		const len = u16be(b, o);
		const end = o + len;
		if (len < 2 || end > b.length) throw new Error('Damaged JPEG: a segment runs past the end of the file');
		segments.push({ marker, start, end, data: o + 2 });
		o = end;
		if (marker === 0xda) {
			while (o + 1 < b.length && !(b[o] === 0xff && b[o + 1] !== 0 && !(b[o + 1] >= 0xd0 && b[o + 1] <= 0xd7) && b[o + 1] !== 0xff)) o++;
			if (o + 1 >= b.length) return { segments, eoi: b.length };
		}
	}
	return { segments, eoi: b.length };
}

function jpegKind(b: Uint8Array, s: JpegSegment): MetaItem | null {
	const size = s.end - s.start;
	const m = s.marker;
	if (m === 0xe1 && startsWith(b, s.data, 'Exif\0')) return { kind: 'EXIF', label: 'EXIF (APP1)', size };
	if (m === 0xe1 && startsWith(b, s.data, XMP_NS)) return { kind: 'XMP', label: 'XMP (APP1)', size };
	if (m === 0xe1 && startsWith(b, s.data, XMP_EXT)) return { kind: 'XMP', label: 'Extended XMP (APP1)', size };
	if (m === 0xe2 && startsWith(b, s.data, 'ICC_PROFILE\0')) return { kind: 'ICC', label: 'ICC colour profile (APP2)', size };
	if (m === 0xe2 && startsWith(b, s.data, 'MPF\0')) return { kind: 'MPF', label: 'Multi-picture index (APP2)', size };
	if (m === 0xed) return { kind: 'IPTC', label: 'Photoshop / IPTC (APP13)', size };
	if (m === 0xfe) return { kind: 'Comment', label: 'Comment (COM)', size };
	if (m === 0xe0 || m === 0xee) return null;
	if (m >= 0xe1 && m <= 0xef) return { kind: 'Other', label: `APP${m - 0xe0} block`, size };
	return null;
}

function jpegExif(b: Uint8Array, segs: JpegSegment[]): Uint8Array | null {
	const s = segs.find((x) => x.marker === 0xe1 && startsWith(b, x.data, 'Exif\0'));
	return s ? b.slice(s.data + 6, s.end) : null;
}

function jpegIcc(b: Uint8Array, segs: JpegSegment[]): Uint8Array | null {
	const parts = segs
		.filter((x) => x.marker === 0xe2 && startsWith(b, x.data, 'ICC_PROFILE\0'))
		.map((x) => ({ seq: b[x.data + 12], data: b.subarray(x.data + 14, x.end) }))
		.sort((a, c) => a.seq - c.seq);
	return parts.length ? concat(parts.map((p) => p.data)) : null;
}

const jpegSegment = (marker: number, payload: Uint8Array) => {
	if (payload.length + 2 > 0xffff) throw new Error('Block is too large for one JPEG segment');
	return concat([new Uint8Array([0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]), payload]);
};

function iccSegments(icc: Uint8Array): Uint8Array[] {
	const max = 0xffff - 2 - 14;
	const count = Math.ceil(icc.length / max);
	if (count > 255) throw new Error('ICC profile is too large for JPEG');
	const out = [];
	for (let i = 0; i < count; i++) {
		out.push(jpegSegment(0xe2, concat([bytesOf('ICC_PROFILE\0'), new Uint8Array([i + 1, count]), icc.subarray(i * max, (i + 1) * max)])));
	}
	return out;
}

function rebuildJpeg(b: Uint8Array, keep: (s: JpegSegment) => boolean, insert: Uint8Array[] = [], dropTrailer = false) {
	const { segments, eoi } = jpegSegments(b);
	const parts: Uint8Array[] = [b.subarray(0, 2)];
	let inserted = insert.length === 0;
	let prevEnd = 2;
	for (const s of segments) {
		if (!inserted && s.marker !== 0xe0) {
			parts.push(...insert);
			inserted = true;
		}
		if (s.start > prevEnd) parts.push(b.subarray(prevEnd, s.start));
		if (keep(s)) parts.push(b.subarray(s.start, s.end));
		prevEnd = s.end;
	}
	if (!inserted) parts.push(...insert);
	parts.push(b.subarray(prevEnd, dropTrailer ? eoi : b.length));
	return concat(parts);
}

interface PngChunk {
	type: string;
	start: number;
	end: number;
	data: number;
	length: number;
}

export function pngChunks(b: Uint8Array): PngChunk[] {
	if (sniff(b) !== 'png') throw new Error('Not a PNG file');
	const out: PngChunk[] = [];
	let o = 8;
	while (o + 12 <= b.length) {
		const length = u32be(b, o);
		const type = ascii(b, o + 4, 4);
		const end = o + 12 + length;
		if (end > b.length) throw new Error(`Damaged PNG: chunk ${type} runs past the end of the file`);
		out.push({ type, start: o, end, data: o + 8, length });
		o = end;
		if (type === 'IEND') break;
	}
	return out;
}

export function pngChunk(type: string, data: Uint8Array): Uint8Array {
	const out = new Uint8Array(12 + data.length);
	const dv = new DataView(out.buffer);
	dv.setUint32(0, data.length);
	out.set(bytesOf(type), 4);
	out.set(data, 8);
	dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
	return out;
}

function pngKind(b: Uint8Array, c: PngChunk): MetaItem | null {
	const size = c.end - c.start;
	switch (c.type) {
		case 'eXIf':
			return { kind: 'EXIF', label: 'EXIF (eXIf)', size };
		case 'iCCP':
			return { kind: 'ICC', label: 'ICC colour profile (iCCP)', size };
		case 'tIME':
			return { kind: 'Timestamp', label: 'Last-modified time (tIME)', size };
		case 'tEXt':
		case 'zTXt':
		case 'iTXt': {
			const key = ascii(b, c.data, Math.min(79, c.length)).split('\0')[0];
			if (key === 'XML:com.adobe.xmp') return { kind: 'XMP', label: `XMP (${c.type})`, size };
			if (key === 'Raw profile type exif' || key === 'Raw profile type APP1') return { kind: 'EXIF', label: `EXIF as text (${c.type} “${key}”)`, size };
			return { kind: 'Text', label: `Text “${key}” (${c.type})`, size };
		}
	}
	return null;
}

function pngIcc(b: Uint8Array, chunks: PngChunk[]): Uint8Array | null {
	const c = chunks.find((x) => x.type === 'iCCP');
	if (!c) return null;
	const data = b.subarray(c.data, c.data + c.length);
	const nul = data.indexOf(0);
	try {
		return unzlibSync(data.subarray(nul + 2));
	} catch {
		return null;
	}
}

function rebuildPng(b: Uint8Array, keep: (c: PngChunk) => boolean, beforeIdat: Uint8Array[] = [], afterIhdr: Uint8Array[] = []) {
	const parts: Uint8Array[] = [b.subarray(0, 8)];
	let placed = false;
	for (const c of pngChunks(b)) {
		if (c.type === 'IDAT' && !placed) {
			parts.push(...beforeIdat);
			placed = true;
		}
		if (keep(c)) parts.push(b.subarray(c.start, c.end));
		if (c.type === 'IHDR') parts.push(...afterIhdr);
	}
	return concat(parts);
}

interface RiffChunk {
	id: string;
	start: number;
	end: number;
	data: number;
	size: number;
}

export function webpChunks(b: Uint8Array): RiffChunk[] {
	if (sniff(b) !== 'webp') throw new Error('Not a WebP file');
	const out: RiffChunk[] = [];
	const total = Math.min(b.length, u32le(b, 4) + 8);
	let o = 12;
	while (o + 8 <= total) {
		const size = u32le(b, o + 4);
		const end = o + 8 + size + (size & 1);
		if (o + 8 + size > b.length) throw new Error('Damaged WebP: a chunk runs past the end of the file');
		out.push({ id: ascii(b, o, 4), start: o, end: Math.min(end, b.length), data: o + 8, size });
		o = end;
	}
	return out;
}

function riffChunk(id: string, data: Uint8Array): Uint8Array {
	const pad = data.length & 1;
	const out = new Uint8Array(8 + data.length + pad);
	out.set(bytesOf(id));
	new DataView(out.buffer).setUint32(4, data.length, true);
	out.set(data, 8);
	return out;
}

function webpKind(c: RiffChunk): MetaItem | null {
	const size = c.end - c.start;
	if (c.id === 'EXIF') return { kind: 'EXIF', label: 'EXIF chunk', size };
	if (c.id === 'XMP ') return { kind: 'XMP', label: 'XMP chunk', size };
	if (c.id === 'ICCP') return { kind: 'ICC', label: 'ICC colour profile (ICCP)', size };
	return null;
}

export function webpInfo(b: Uint8Array): { width: number; height: number; alpha: boolean; animated: boolean } {
	const chunks = webpChunks(b);
	const x = chunks.find((c) => c.id === 'VP8X');
	if (x) {
		const d = x.data;
		return {
			width: 1 + (b[d + 4] | (b[d + 5] << 8) | (b[d + 6] << 16)),
			height: 1 + (b[d + 7] | (b[d + 8] << 8) | (b[d + 9] << 16)),
			alpha: !!(b[d] & 0x10),
			animated: !!(b[d] & 0x02)
		};
	}
	const l = chunks.find((c) => c.id === 'VP8L');
	if (l) {
		const bits = u32le(b, l.data + 1);
		return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff), alpha: !!((bits >>> 28) & 1), animated: false };
	}
	const v = chunks.find((c) => c.id === 'VP8 ');
	if (v) return { width: u16le(b, v.data + 6) & 0x3fff, height: u16le(b, v.data + 8) & 0x3fff, alpha: false, animated: false };
	throw new Error('Damaged WebP: no image data');
}

function rebuildWebp(b: Uint8Array, keep: (c: RiffChunk) => boolean, add: { icc?: Uint8Array; exif?: Uint8Array } = {}) {
	const info = webpInfo(b);
	const kept = webpChunks(b).filter((c) => c.id !== 'VP8X' && keep(c));
	const has = (id: string) => kept.some((c) => c.id === id);
	const icc = !!add.icc || has('ICCP');
	const exif = !!add.exif || has('EXIF');
	const xmp = has('XMP ');
	const needsX = icc || exif || xmp || info.animated || info.alpha || has('ALPH');
	const parts: Uint8Array[] = [];
	if (needsX) {
		const vp8x = new Uint8Array(10);
		vp8x[0] = (icc ? 0x20 : 0) | (info.alpha || has('ALPH') ? 0x10 : 0) | (exif ? 0x08 : 0) | (xmp ? 0x04 : 0) | (info.animated ? 0x02 : 0);
		const w = info.width - 1;
		const h = info.height - 1;
		vp8x.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 4);
		parts.push(riffChunk('VP8X', vp8x));
	}
	if (add.icc) parts.push(riffChunk('ICCP', add.icc));
	for (const c of kept.filter((c) => c.id === 'ICCP' && !add.icc)) parts.push(b.subarray(c.start, c.end));
	for (const c of kept.filter((c) => !['ICCP', 'EXIF', 'XMP '].includes(c.id))) parts.push(b.subarray(c.start, c.end));
	if (add.exif) parts.push(riffChunk('EXIF', add.exif));
	for (const c of kept.filter((c) => c.id === 'EXIF' && !add.exif)) parts.push(b.subarray(c.start, c.end));
	for (const c of kept.filter((c) => c.id === 'XMP ')) parts.push(b.subarray(c.start, c.end));
	const body = concat(parts);
	const head = new Uint8Array(12);
	head.set(bytesOf('RIFF'));
	new DataView(head.buffer).setUint32(4, body.length + 4, true);
	head.set(bytesOf('WEBP'), 8);
	return concat([head, body]);
}

const hasGpsText = (b: Uint8Array, start: number, end: number) => {
	const s = ascii(b, start, Math.min(end - start, 4_000_000));
	return /exif:GPS(Latitude|Longitude)/.test(s);
};

export function readMetadata(b: Uint8Array): MetaReport {
	const format = sniff(b);
	if (!format) throw new Error('Unknown file type');
	let items: MetaItem[] = [];
	let exif: Uint8Array | null = null;
	let icc: Uint8Array | null = null;
	if (format === 'jpeg') {
		const { segments, eoi } = jpegSegments(b);
		items = segments.map((s) => jpegKind(b, s)).filter((x): x is MetaItem => !!x);
		if (eoi < b.length) items.push({ kind: 'Trailer', label: 'Data after the end of the image (often a second picture or depth map)', size: b.length - eoi });
		exif = jpegExif(b, segments);
		icc = jpegIcc(b, segments);
	} else if (format === 'png') {
		const chunks = pngChunks(b);
		items = chunks.map((c) => pngKind(b, c)).filter((x): x is MetaItem => !!x);
		const e = chunks.find((c) => c.type === 'eXIf');
		exif = e ? b.slice(e.data, e.data + e.length) : null;
		icc = pngIcc(b, chunks);
	} else if (format === 'webp') {
		const chunks = webpChunks(b);
		items = chunks.map(webpKind).filter((x): x is MetaItem => !!x);
		const e = chunks.find((c) => c.id === 'EXIF');
		if (e) {
			const skip = startsWith(b, e.data, 'Exif\0\0') ? 6 : 0;
			exif = b.slice(e.data + skip, e.data + e.size);
		}
		const i = chunks.find((c) => c.id === 'ICCP');
		icc = i ? b.slice(i.data, i.data + i.size) : null;
	}
	return {
		format,
		items,
		exif,
		icc,
		orientation: exifOrientation(exif),
		hasGps: exifHasGps(exif),
		editable: format === 'jpeg' || format === 'png' || format === 'webp'
	};
}

export function stripMetadata(b: Uint8Array, opts: StripOptions = {}): StripResult {
	const report = readMetadata(b);
	if (!report.editable) throw new Error(`Metadata can only be removed from JPEG, PNG and WebP files, not ${formatLabel[report.format]}.`);
	const removed: MetaItem[] = [];
	const { keepIcc = true, keepOrientation = true, gpsOnly = false } = opts;

	if (gpsOnly) {
		const exif = report.hasGps && report.exif ? scrubGps(report.exif) : null;
		const xmpGps = (start: number, end: number) => hasGpsText(b, start, end);
		let bytes: Uint8Array<ArrayBuffer>;
		if (report.format === 'jpeg') {
			const segs = jpegSegments(b).segments;
			const dropXmp = (s: JpegSegment) => s.marker === 0xe1 && (startsWith(b, s.data, XMP_NS) || startsWith(b, s.data, XMP_EXT)) && xmpGps(s.data, s.end);
			if (segs.some(dropXmp)) removed.push({ kind: 'XMP', label: 'XMP (it repeats the location)', size: 0 });
			bytes = rebuildJpeg(b, (s) => !dropXmp(s));
			if (exif) bytes = setExif(bytes, exif);
		} else if (report.format === 'png') {
			const dropXmp = (c: PngChunk) => pngKind(b, c)?.kind === 'XMP' && xmpGps(c.data, c.end);
			if (pngChunks(b).some(dropXmp)) removed.push({ kind: 'XMP', label: 'XMP (it repeats the location)', size: 0 });
			bytes = rebuildPng(b, (c) => !dropXmp(c));
			if (exif) bytes = setExif(bytes, exif);
		} else {
			const dropXmp = (c: RiffChunk) => c.id === 'XMP ' && xmpGps(c.data, c.end);
			if (webpChunks(b).some(dropXmp)) removed.push({ kind: 'XMP', label: 'XMP (it repeats the location)', size: 0 });
			bytes = rebuildWebp(b, (c) => !dropXmp(c));
			if (exif) bytes = setExif(bytes, exif);
		}
		if (exif) removed.unshift({ kind: 'EXIF', label: 'GPS location in EXIF', size: 0 });
		return { bytes, removed };
	}

	const orient = keepOrientation && report.orientation !== 1 ? orientationOnlyExif(report.orientation) : null;
	let bytes: Uint8Array<ArrayBuffer>;
	if (report.format === 'jpeg') {
		bytes = rebuildJpeg(
			b,
			(s) => {
				const k = jpegKind(b, s);
				if (!k || (k.kind === 'ICC' && keepIcc)) return true;
				removed.push(k);
				return false;
			},
			orient ? [jpegSegment(0xe1, concat([bytesOf('Exif\0\0'), orient]))] : [],
			true
		);
		const t = report.items.find((i) => i.kind === 'Trailer');
		if (t) removed.push(t);
	} else if (report.format === 'png') {
		bytes = rebuildPng(
			b,
			(c) => {
				const k = pngKind(b, c);
				if (!k || (k.kind === 'ICC' && keepIcc)) return true;
				removed.push(k);
				return false;
			},
			orient ? [pngChunk('eXIf', orient)] : []
		);
	} else {
		bytes = rebuildWebp(
			b,
			(c) => {
				const k = webpKind(c);
				if (!k || (k.kind === 'ICC' && keepIcc)) return true;
				removed.push(k);
				return false;
			},
			orient ? { exif: orient } : {}
		);
	}
	return { bytes, removed };
}

export function setExif(b: Uint8Array, tiff: Uint8Array | null): Uint8Array<ArrayBuffer> {
	const format = sniff(b);
	if (format === 'jpeg') {
		const isExif = (s: JpegSegment) => s.marker === 0xe1 && startsWith(b, s.data, 'Exif\0');
		return rebuildJpeg(b, (s) => !isExif(s), tiff ? [jpegSegment(0xe1, concat([bytesOf('Exif\0\0'), tiff]))] : []);
	}
	if (format === 'png') return rebuildPng(b, (c) => c.type !== 'eXIf', tiff ? [pngChunk('eXIf', tiff)] : []);
	if (format === 'webp') return rebuildWebp(b, (c) => c.id !== 'EXIF', tiff ? { exif: tiff } : {});
	throw new Error('EXIF can only be written to JPEG, PNG and WebP files');
}

export function setIcc(b: Uint8Array, icc: Uint8Array | null): Uint8Array<ArrayBuffer> {
	const format = sniff(b);
	if (format === 'jpeg') {
		const isIcc = (s: JpegSegment) => s.marker === 0xe2 && startsWith(b, s.data, 'ICC_PROFILE\0');
		return rebuildJpeg(b, (s) => !isIcc(s), icc ? iccSegments(icc) : []);
	}
	if (format === 'png') {
		const chunk = icc ? [pngChunk('iCCP', concat([bytesOf('ICC profile\0\0'), zlibSync(icc, { level: 9 })]))] : [];
		return rebuildPng(b, (c) => c.type !== 'iCCP' && !(icc && c.type === 'sRGB'), [], chunk);
	}
	if (format === 'webp') return rebuildWebp(b, (c) => c.id !== 'ICCP', icc ? { icc } : {});
	throw new Error('A colour profile can only be written to JPEG, PNG and WebP files');
}

export function iccName(icc: Uint8Array): string {
	try {
		const n = u32be(icc, 128);
		for (let i = 0; i < n; i++) {
			const at = 132 + i * 12;
			if (ascii(icc, at, 4) !== 'desc') continue;
			const off = u32be(icc, at + 4);
			const type = ascii(icc, off, 4);
			if (type === 'desc') return ascii(icc, off + 12, u32be(icc, off + 8) - 1);
			if (type === 'mluc') {
				const len = u32be(icc, off + 20);
				const start = off + u32be(icc, off + 24);
				let s = '';
				for (let j = 0; j < len; j += 2) s += String.fromCharCode(u16be(icc, start + j));
				return s;
			}
		}
	} catch {
	}
	return 'Unnamed profile';
}

export interface Pixels {
	width: number;
	height: number;
	data: Uint8ClampedArray<ArrayBuffer>;
}

export function applyOrientation(p: Pixels, orientation: number): Pixels {
	if (orientation <= 1 || orientation > 8) return p;
	const { width: w, height: h, data } = p;
	const swap = orientation >= 5;
	const W = swap ? h : w;
	const H = swap ? w : h;
	const src = new Uint32Array(data.buffer, data.byteOffset, w * h);
	const out = new Uint8ClampedArray(W * H * 4);
	const dst = new Uint32Array(out.buffer);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			let dx: number, dy: number;
			switch (orientation) {
				case 2: [dx, dy] = [w - 1 - x, y]; break;
				case 3: [dx, dy] = [w - 1 - x, h - 1 - y]; break;
				case 4: [dx, dy] = [x, h - 1 - y]; break;
				case 5: [dx, dy] = [y, x]; break;
				case 6: [dx, dy] = [h - 1 - y, x]; break;
				case 7: [dx, dy] = [h - 1 - y, w - 1 - x]; break;
				default: [dx, dy] = [y, w - 1 - x];
			}
			dst[dy * W + dx] = src[y * w + x];
		}
	}
	return { width: W, height: H, data: out };
}

export interface PixelCompare {
	identical: boolean;
	different: number;
	hiddenOnly: number;
	maxDelta: number;
}

export function comparePixels(a: Pixels, b: Pixels): PixelCompare {
	if (a.width !== b.width || a.height !== b.height) return { identical: false, different: a.width * a.height, hiddenOnly: 0, maxDelta: 255 };
	let different = 0;
	let hiddenOnly = 0;
	let maxDelta = 0;
	const x = a.data;
	const y = b.data;
	for (let i = 0; i < x.length; i += 4) {
		if (x[i] === y[i] && x[i + 1] === y[i + 1] && x[i + 2] === y[i + 2] && x[i + 3] === y[i + 3]) continue;
		different++;
		if (x[i + 3] === 0 && y[i + 3] === 0) {
			hiddenOnly++;
			continue;
		}
		for (let c = 0; c < 4; c++) maxDelta = Math.max(maxDelta, Math.abs(x[i + c] - y[i + c]));
	}
	return { identical: different === 0, different, hiddenOnly, maxDelta };
}

export function decodeDib(b: Uint8Array, offset: number, opts: { ico?: boolean; pixelOffset?: number } = {}): Pixels {
	const headerSize = u32le(b, offset);
	if (headerSize < 40) throw new Error('Old-style (OS/2) bitmaps are not supported');
	const width = s32le(b, offset + 4);
	let height = s32le(b, offset + 8);
	const bpp = u16le(b, offset + 14);
	const compression = u32le(b, offset + 16);
	const clrUsed = u32le(b, offset + 32);
	if (opts.ico) height = height / 2;
	const topDown = height < 0;
	height = Math.abs(height);
	if (width <= 0 || height <= 0 || width > 30000 || height > 30000) throw new Error('Bitmap has an invalid size');
	if (![1, 4, 8, 24, 32].includes(bpp)) throw new Error(`${bpp}-bit bitmaps are not supported`);
	if (compression !== 0 && !(compression === 3 && bpp === 32)) throw new Error('Compressed (RLE) bitmaps are not supported');

	let masks = [0x00ff0000, 0x0000ff00, 0x000000ff, 0xff000000];
	if (compression === 3) {
		const at = headerSize >= 52 ? offset + 40 : offset + 40;
		masks = [u32le(b, at), u32le(b, at + 4), u32le(b, at + 8), headerSize >= 56 ? u32le(b, at + 12) : 0];
	}
	const paletteAt = offset + headerSize + (compression === 3 && headerSize === 40 ? 12 : 0);
	const colors = bpp <= 8 ? clrUsed || 1 << bpp : 0;
	const pixelsAt = opts.pixelOffset ?? paletteAt + colors * 4;
	const stride = ((width * bpp + 31) >>> 5) * 4;
	if (pixelsAt + stride * height > b.length) throw new Error('Bitmap data is cut short');

	const out = new Uint8ClampedArray(width * height * 4);
	const shift = (m: number) => (m ? Math.clz32(0) - Math.clz32(m & -m) : 0);
	const sh = masks.map(shift);
	const scale = masks.map((m, i) => (m ? 255 / (m >>> sh[i]) : 0));
	let anyAlpha = false;
	for (let y = 0; y < height; y++) {
		const row = pixelsAt + (topDown ? y : height - 1 - y) * stride;
		for (let x = 0; x < width; x++) {
			const o = (y * width + x) * 4;
			if (bpp === 32) {
				const v = u32le(b, row + x * 4);
				for (let c = 0; c < 3; c++) out[o + c] = Math.round(((v & masks[c]) >>> sh[c]) * scale[c]);
				out[o + 3] = masks[3] ? Math.round(((v & masks[3]) >>> sh[3]) * scale[3]) : 255;
				if (out[o + 3]) anyAlpha = true;
			} else if (bpp === 24) {
				const p = row + x * 3;
				out[o] = b[p + 2];
				out[o + 1] = b[p + 1];
				out[o + 2] = b[p];
				out[o + 3] = 255;
			} else {
				const bit = x * bpp;
				const byte = b[row + (bit >>> 3)];
				const idx = (byte >>> (8 - bpp - (bit & 7))) & ((1 << bpp) - 1);
				const p = paletteAt + idx * 4;
				out[o] = b[p + 2];
				out[o + 1] = b[p + 1];
				out[o + 2] = b[p];
				out[o + 3] = 255;
			}
		}
	}
	if (bpp === 32 && !anyAlpha) for (let i = 3; i < out.length; i += 4) out[i] = 255;

	if (opts.ico && (bpp < 32 || !anyAlpha)) {
		const maskAt = pixelsAt + stride * height;
		const mStride = ((width + 31) >>> 5) * 4;
		if (maskAt + mStride * height <= b.length) {
			for (let y = 0; y < height; y++) {
				const row = maskAt + (topDown ? y : height - 1 - y) * mStride;
				for (let x = 0; x < width; x++) if ((b[row + (x >>> 3)] >>> (7 - (x & 7))) & 1) out[(y * width + x) * 4 + 3] = 0;
			}
		}
	}
	return { width, height, data: out };
}

export function decodeBmp(b: Uint8Array): Pixels {
	if (sniff(b) !== 'bmp') throw new Error('Not a BMP file');
	return decodeDib(b, 14, { pixelOffset: u32le(b, 10) });
}

export interface IcoEntry {
	width: number;
	height: number;
	bpp: number;
	format: 'png' | 'bmp';
	data: Uint8Array;
}

export function readIco(b: Uint8Array): IcoEntry[] {
	if (sniff(b) !== 'ico') throw new Error('Not an ICO file');
	const n = u16le(b, 4);
	const out: IcoEntry[] = [];
	for (let i = 0; i < n; i++) {
		const at = 6 + i * 16;
		if (at + 16 > b.length) throw new Error('Damaged ICO: the directory is cut short');
		const size = u32le(b, at + 8);
		const offset = u32le(b, at + 12);
		if (offset + size > b.length) throw new Error(`Damaged ICO: image ${i + 1} runs past the end of the file`);
		const data = b.subarray(offset, offset + size);
		const png = sniff(data) === 'png';
		const width = png ? u32be(data, 16) : s32le(data, 4);
		const height = png ? u32be(data, 20) : Math.abs(s32le(data, 8)) / 2;
		const bpp = png ? (data[25] === 6 || data[25] === 4 ? 32 : data[24] * (data[25] === 2 ? 3 : 1)) : u16le(data, 14);
		out.push({ width, height, bpp, format: png ? 'png' : 'bmp', data });
	}
	return out;
}

export function writeIco(pngs: { width: number; height: number; data: Uint8Array }[]): Uint8Array<ArrayBuffer> {
	const head = new Uint8Array(6 + pngs.length * 16);
	const dv = new DataView(head.buffer);
	dv.setUint16(2, 1, true);
	dv.setUint16(4, pngs.length, true);
	let offset = head.length;
	pngs.forEach((p, i) => {
		const at = 6 + i * 16;
		if (p.width > 256 || p.height > 256) throw new Error('ICO images can be at most 256×256');
		head[at] = p.width === 256 ? 0 : p.width;
		head[at + 1] = p.height === 256 ? 0 : p.height;
		dv.setUint16(at + 4, 1, true);
		dv.setUint16(at + 6, 32, true);
		dv.setUint32(at + 8, p.data.length, true);
		dv.setUint32(at + 12, offset, true);
		offset += p.data.length;
	});
	return concat([head, ...pngs.map((p) => p.data)]);
}

export function pngSize(b: Uint8Array): { width: number; height: number } {
	if (sniff(b) !== 'png') throw new Error('Not a PNG file');
	return { width: u32be(b, 16), height: u32be(b, 20) };
}

export function encodePng(p: Pixels, level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 1): Uint8Array<ArrayBuffer> {
	const row = p.width * 4 + 1;
	const raw = new Uint8Array(row * p.height);
	for (let y = 0; y < p.height; y++) raw.set(p.data.subarray(y * p.width * 4, (y + 1) * p.width * 4), y * row + 1);
	const ihdr = new Uint8Array(13);
	const dv = new DataView(ihdr.buffer);
	dv.setUint32(0, p.width);
	dv.setUint32(4, p.height);
	ihdr.set([8, 6, 0, 0, 0], 8);
	return concat([bytesOf('\x89PNG\r\n\x1a\n'), pngChunk('IHDR', ihdr), pngChunk('IDAT', zlibSync(raw, { level })), pngChunk('IEND', new Uint8Array())]);
}
