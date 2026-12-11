import { describe, expect, it } from 'vitest';
import { zlibSync } from 'fflate';
import {
	applyOrientation, comparePixels, decodeBmp, decodeDib, exifHasGps, exifOrientation, iccName, orientationOnlyExif,
	pngChunk, pngChunks, readIco, readMetadata, scrubGps, setExif, setIcc, sniff, stripMetadata, webpInfo, writeIco
} from '../src/image';

const b = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const seg = (m: number, payload: Uint8Array) => cat(new Uint8Array([0xff, m, (payload.length + 2) >> 8, (payload.length + 2) & 255]), payload);

function exifWithGps(orientation = 6) {
	const t = new Uint8Array(100);
	const dv = new DataView(t.buffer);
	t.set(b('II*\0')); dv.setUint32(4, 8, true);
	dv.setUint16(8, 2, true);
	dv.setUint16(10, 0x0112, true); dv.setUint16(12, 3, true); dv.setUint32(14, 1, true); dv.setUint16(18, orientation, true);
	dv.setUint16(22, 0x8825, true); dv.setUint16(24, 4, true); dv.setUint32(26, 1, true); dv.setUint32(30, 38, true);
	dv.setUint32(34, 0, true);
	dv.setUint16(38, 1, true);
	dv.setUint16(40, 2, true); dv.setUint16(42, 5, true); dv.setUint32(44, 3, true); dv.setUint32(48, 60, true);
	dv.setUint32(52, 0, true);
	for (let i = 0; i < 24; i++) t[60 + i] = 0x11 + i;
	return t;
}

const scan = new Uint8Array([0x12, 0xff, 0x00, 0x34, 0xff, 0xd3, 0x56]);
const icc = (() => { const p = new Uint8Array(200); p.set(b('desc'), 132); new DataView(p.buffer).setUint32(128, 1); new DataView(p.buffer).setUint32(136, 144); new DataView(p.buffer).setUint32(140, 40); p.set(b('desc'), 144); new DataView(p.buffer).setUint32(152, 9); p.set(b('Test RGB\0'), 156); return p; })();

function jpeg() {
	return cat(
		new Uint8Array([0xff, 0xd8]),
		seg(0xe0, b('JFIF\0\x01\x01\0\0\x01\0\x01\0\0')),
		seg(0xe1, cat(b('Exif\0\0'), exifWithGps())),
		seg(0xe1, b('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><exif:GPSLatitude>1</exif:GPSLatitude></x:xmpmeta>')),
		seg(0xe2, cat(b('ICC_PROFILE\0'), new Uint8Array([1, 1]), icc)),
		seg(0xfe, b('made by a camera')),
		seg(0xdb, new Uint8Array(65)),
		seg(0xda, new Uint8Array([1, 1, 0, 0, 0x3f, 0])),
		scan,
		new Uint8Array([0xff, 0xd9]),
		b('TRAILER-SECOND-IMAGE')
	);
}
const imageData = (x: Uint8Array) => { const s = readMetadata(x); return s; };

describe('sniff', () => {
	it('recognises formats by their bytes', () => {
		expect(sniff(jpeg())).toBe('jpeg');
		expect(sniff(b('\x89PNG\r\n\x1a\nxxxx'))).toBe('png');
		expect(sniff(b('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
		expect(sniff(cat(new Uint8Array([0, 0, 0, 0x1c]), b('ftypheic\0\0\0\0mif1heic')))).toBe('heic');
		expect(sniff(cat(new Uint8Array([0, 0, 0, 0x1c]), b('ftypavif\0\0\0\0mif1miaf')))).toBe('avif');
		expect(sniff(new Uint8Array([0, 0, 1, 0, 1, 0]))).toBe('ico');
		expect(sniff(b('hello'))).toBe(null);
	});
});

describe('JPEG metadata', () => {
	it('lists blocks, EXIF orientation, GPS, ICC and trailing data', () => {
		const r = imageData(jpeg());
		expect(r.items.map((i) => i.kind)).toEqual(['EXIF', 'XMP', 'ICC', 'Comment', 'Trailer']);
		expect(r.orientation).toBe(6);
		expect(r.hasGps).toBe(true);
		expect(iccName(r.icc!)).toBe('Test RGB');
	});
	it('strips everything except ICC, keeps orientation, and copies scan data unchanged', () => {
		const { bytes, removed } = stripMetadata(jpeg());
		expect(removed.map((i) => i.kind)).toEqual(['EXIF', 'XMP', 'Comment', 'Trailer']);
		const r = readMetadata(bytes);
		expect(r.items.map((i) => i.kind)).toEqual(['EXIF', 'ICC']);
		expect(r.orientation).toBe(6);
		expect(r.hasGps).toBe(false);
		const s = Array.from(bytes).join(',');
		expect(s).toContain(Array.from(scan).join(','));
		expect(bytes.at(-2)).toBe(0xff);
		expect(bytes.at(-1)).toBe(0xd9);
		expect(String.fromCharCode(...bytes.subarray(6, 10))).toBe('JFIF');
	});
	it('can drop the profile and orientation too', () => {
		const { bytes } = stripMetadata(jpeg(), { keepIcc: false, keepOrientation: false });
		expect(readMetadata(bytes).items).toEqual([]);
	});
	it('GPS-only removal empties the GPS directory and drops XMP that repeats it', () => {
		const { bytes, removed } = stripMetadata(jpeg(), { gpsOnly: true });
		const r = readMetadata(bytes);
		expect(r.hasGps).toBe(false);
		expect(r.orientation).toBe(6);
		expect(r.exif!.length).toBe(exifWithGps().length);
		expect(r.items.map((i) => i.kind)).toEqual(['EXIF', 'ICC', 'Comment', 'Trailer']);
		expect(removed.map((i) => i.kind)).toEqual(['EXIF', 'XMP']);
	});
	it('replaces the ICC profile, splitting large ones over several segments', () => {
		const big = new Uint8Array(150_000).map((_, i) => i & 255);
		const out = setIcc(jpeg(), big);
		expect(readMetadata(out).icc).toEqual(big);
		expect(readMetadata(out).items.filter((i) => i.kind === 'ICC')).toHaveLength(3);
	});
	it('rejects files that are not JPEG markers', () => {
		expect(() => readMetadata(cat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff]), new Uint8Array(4)))).toThrow(/runs past/);
	});
});

describe('EXIF helpers', () => {
	it('reads orientation and GPS, scrubs GPS without moving anything', () => {
		const t = exifWithGps(8);
		expect(exifOrientation(t)).toBe(8);
		expect(exifHasGps(t)).toBe(true);
		const s = scrubGps(t);
		expect(s.length).toBe(t.length);
		expect(exifHasGps(s)).toBe(false);
		expect(exifOrientation(s)).toBe(8);
		expect(s.subarray(60, 84).every((x) => x === 0)).toBe(true);
		expect(exifOrientation(orientationOnlyExif(3))).toBe(3);
		expect(exifOrientation(b('garbage'))).toBe(1);
	});
});

function png(extra: Uint8Array[] = []) {
	const ihdr = new Uint8Array([0, 0, 0, 2, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
	const idat = zlibSync(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8]));
	return cat(b('\x89PNG\r\n\x1a\n'), pngChunk('IHDR', ihdr), ...extra, pngChunk('IDAT', idat), pngChunk('IEND', new Uint8Array()));
}

describe('PNG metadata', () => {
	const file = png([
		pngChunk('iCCP', cat(b('sRGB-ish\0\0'), zlibSync(icc))),
		pngChunk('tEXt', b('Author\0Someone')),
		pngChunk('iTXt', b('XML:com.adobe.xmp\0\0\0\0\0<x/>')),
		pngChunk('eXIf', exifWithGps(3)),
		pngChunk('tIME', new Uint8Array(7)),
		pngChunk('pHYs', new Uint8Array(9))
	]);
	it('lists chunks and reads the compressed profile', () => {
		const r = readMetadata(file);
		expect(r.items.map((i) => i.kind)).toEqual(['ICC', 'Text', 'XMP', 'EXIF', 'Timestamp']);
		expect(r.icc).toEqual(icc);
		expect(r.orientation).toBe(3);
	});
	it('strips with valid CRCs and keeps pHYs and pixel data', () => {
		const { bytes } = stripMetadata(file);
		const types = pngChunks(bytes).map((c) => c.type);
		expect(types).toEqual(['IHDR', 'iCCP', 'pHYs', 'eXIf', 'IDAT', 'IEND']);
		expect(readMetadata(bytes).orientation).toBe(3);
		expect(stripMetadata(bytes, { keepIcc: false, keepOrientation: false }).bytes.length).toBeLessThan(bytes.length);
	});
	it('writes a profile in place of sRGB', () => {
		const out = setIcc(png([pngChunk('sRGB', new Uint8Array([0]))]), icc);
		expect(pngChunks(out).map((c) => c.type)).toEqual(['IHDR', 'iCCP', 'IDAT', 'IEND']);
		expect(readMetadata(out).icc).toEqual(icc);
	});
});

describe('WebP', () => {
	const riff = (chunks: Uint8Array[]) => {
		const body = cat(b('WEBP'), ...chunks);
		const h = cat(b('RIFF'), new Uint8Array(4));
		new DataView(h.buffer).setUint32(4, body.length, true);
		return cat(h, body);
	};
	const chunk = (id: string, d: Uint8Array) => { const h = cat(b(id), new Uint8Array(4)); new DataView(h.buffer).setUint32(4, d.length, true); return cat(h, d, d.length & 1 ? new Uint8Array(1) : new Uint8Array()); };
	const vp8l = (w: number, h: number, alpha: boolean) => { const d = new Uint8Array(9); d[0] = 0x2f; new DataView(d.buffer).setUint32(1, (w - 1) | ((h - 1) << 14) | ((alpha ? 1 : 0) << 28), true); return chunk('VP8L', d); };

	it('adds an ICC profile by converting a simple file to the extended format', () => {
		const simple = riff([vp8l(300, 200, true)]);
		expect(webpInfo(simple)).toEqual({ width: 300, height: 200, alpha: true, animated: false });
		const out = setIcc(simple, icc);
		expect(webpInfo(out)).toEqual({ width: 300, height: 200, alpha: true, animated: false });
		const r = readMetadata(out);
		expect(r.icc).toEqual(icc);
		expect(new DataView(out.buffer).getUint32(4, true)).toBe(out.length - 8);
		expect(out[20] & 0x30).toBe(0x30);
	});
	it('strips EXIF and XMP and clears their flags', () => {
		const withMeta = setExif(riff([vp8l(10, 10, false), chunk('XMP ', b('<x/>'))]), exifWithGps());
		expect(readMetadata(withMeta).items.map((i) => i.kind)).toEqual(['EXIF', 'XMP']);
		const { bytes } = stripMetadata(withMeta, { keepOrientation: false });
		expect(readMetadata(bytes).items).toEqual([]);
		expect(String.fromCharCode(...bytes.subarray(12, 16))).toBe('VP8L');
	});
});

describe('pixels', () => {
	const img = () => ({ width: 3, height: 2, data: new Uint8ClampedArray([0, 1, 2, 3, 4, 5].flatMap((i) => [i, 0, 0, 255])) });
	const reds = (p: { width: number; data: Uint8ClampedArray }) => Array.from({ length: p.data.length / 4 }, (_, i) => p.data[i * 4]);
	it.each([
		[1, 3, [0, 1, 2, 3, 4, 5]],
		[2, 3, [2, 1, 0, 5, 4, 3]],
		[3, 3, [5, 4, 3, 2, 1, 0]],
		[4, 3, [3, 4, 5, 0, 1, 2]],
		[5, 2, [0, 3, 1, 4, 2, 5]],
		[6, 2, [3, 0, 4, 1, 5, 2]],
		[7, 2, [5, 2, 4, 1, 3, 0]],
		[8, 2, [2, 5, 1, 4, 0, 3]]
	])('orientation %i', (o, w, expected) => {
		const r = applyOrientation(img(), o);
		expect(r.width).toBe(w);
		expect(reds(r)).toEqual(expected);
	});
	it('compares pixels and ignores colour under full transparency separately', () => {
		const a = img();
		const c = img();
		expect(comparePixels(a, c).identical).toBe(true);
		c.data[0] = 9;
		expect(comparePixels(a, c)).toMatchObject({ identical: false, different: 1, maxDelta: 9 });
		a.data[3] = 0; c.data[3] = 0;
		expect(comparePixels(a, c)).toMatchObject({ different: 1, hiddenOnly: 1, maxDelta: 0 });
	});
});

describe('BMP and ICO', () => {
	const bmp24 = () => {
		const px = new Uint8Array([0, 0, 255, 0, 255, 0, 0, 0, 255, 0, 0, 255, 255, 255, 0, 0]);
		const h = new Uint8Array(54);
		const dv = new DataView(h.buffer);
		h.set(b('BM')); dv.setUint32(2, 54 + px.length, true); dv.setUint32(10, 54, true);
		dv.setUint32(14, 40, true); dv.setInt32(18, 2, true); dv.setInt32(22, 2, true); dv.setUint16(26, 1, true); dv.setUint16(28, 24, true);
		return cat(h, px);
	};
	it('decodes 24-bit BMP bottom-up rows into RGBA', () => {
		const p = decodeBmp(bmp24());
		expect(Array.from(p.data)).toEqual([0, 0, 255, 255, 255, 255, 255, 255, 255, 0, 0, 255, 0, 255, 0, 255]);
	});
	it('decodes a 1-bit ICO entry with palette and transparency mask', () => {
		const d = new Uint8Array(40 + 8 + 8 + 8);
		const dv = new DataView(d.buffer);
		dv.setUint32(0, 40, true); dv.setInt32(4, 2, true); dv.setInt32(8, 4, true); dv.setUint16(12, 1, true); dv.setUint16(14, 1, true);
		d.set([0, 0, 0, 0, 255, 255, 255, 0], 40);
		d.set([0b01000000, 0, 0, 0, 0b10000000, 0, 0, 0], 48);
		d.set([0b10000000, 0, 0, 0, 0, 0, 0, 0], 56);
		const p = decodeDib(d, 0, { ico: true });
		expect(p.width).toBe(2);
		expect(p.height).toBe(2);
		expect(Array.from(p.data)).toEqual([255, 255, 255, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255]);
	});
	it('writes PNGs into an ICO and reads them back byte for byte', () => {
		const p16 = png();
		const ico = writeIco([{ width: 16, height: 16, data: p16 }, { width: 256, height: 256, data: p16 }]);
		expect(sniff(ico)).toBe('ico');
		const e = readIco(ico);
		expect(e).toHaveLength(2);
		expect(e[0].format).toBe('png');
		expect(e[0].data).toEqual(p16);
		expect(ico[6 + 16]).toBe(0);
		expect(() => writeIco([{ width: 512, height: 512, data: p16 }])).toThrow();
	});
});

import { composite, crop, drawStrokes } from '../src/compose';
import { exifWithOrientation } from '../src/image';

describe('compose', () => {
	const solid = (w: number, h: number, rgba: number[]) => ({ width: w, height: h, data: new Uint8ClampedArray(Array.from({ length: w * h }, () => rgba).flat()) });
	it('crops rows exactly', () => {
		const p = { width: 3, height: 3, data: new Uint8ClampedArray(Array.from({ length: 9 }, (_, i) => [i, 0, 0, 255]).flat()) };
		const c = crop(p, 1, 1, 2, 2);
		expect([c.width, c.height]).toEqual([2, 2]);
		expect(Array.from({ length: 4 }, (_, i) => c.data[i * 4])).toEqual([4, 5, 7, 8]);
		expect(crop(p, 2, 2, 10, 10).width).toBe(1);
	});
	it('composites with straight alpha and opacity, clipped to the base', () => {
		const base = solid(2, 1, [0, 0, 255, 255]);
		composite(base, solid(1, 1, [255, 0, 0, 255]), 1, 0, 0.5);
		expect(Array.from(base.data)).toEqual([0, 0, 255, 255, 128, 0, 128, 255]);
		const clear = solid(1, 1, [0, 0, 0, 0]);
		composite(clear, solid(1, 1, [10, 20, 30, 255]), 0, 0, 0.5);
		expect(Array.from(clear.data)).toEqual([10, 20, 30, 128]);
		expect(() => composite(solid(1, 1, [0, 0, 0, 255]), solid(3, 3, [1, 1, 1, 255]), -5, -5)).not.toThrow();
	});
	it('draws anti-aliased strokes', () => {
		const p = drawStrokes(10, 10, [{ points: [[1, 5], [9, 5]], width: 2 }], [0, 0, 128]);
		expect(p.data[(5 * 10 + 5) * 4 + 3]).toBe(255);
		expect(p.data[(0 * 10 + 5) * 4 + 3]).toBe(0);
		expect(p.data[(5 * 10 + 5) * 4 + 2]).toBe(128);
	});
	it('sets orientation inside a copy of EXIF', () => {
		const t = orientationOnlyExif(6);
		expect(exifOrientation(exifWithOrientation(t, 1))).toBe(1);
		expect(exifOrientation(t)).toBe(6);
	});
});

import { encodePng } from '../src/image';
import { inkBounds, knockOutWhite, placements } from '../src/compose';

describe('encodePng and layout helpers', () => {
	it('encodes a valid PNG', () => {
		const p = { width: 2, height: 1, data: new Uint8ClampedArray([1, 2, 3, 4, 5, 6, 7, 8]) };
		const out = encodePng(p);
		expect(sniff(out)).toBe('png');
		expect(pngChunks(out).map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
	});
	it('places one overlay at an anchor, or tiles the image', () => {
		expect(placements(100, 50, 20, 10, { anchor: 'br', margin: 5 })).toEqual([[75, 35]]);
		expect(placements(100, 50, 20, 10, { anchor: 'c', margin: 5 })).toEqual([[40, 20]]);
		const t = placements(100, 50, 20, 10, { anchor: 'c', margin: 0, tile: true, gap: 10 });
		expect(t.length).toBeGreaterThan(8);
		expect(Math.min(...t.map((p) => p[0]))).toBeLessThanOrEqual(0);
	});
	it('finds ink and knocks out white paper', () => {
		const p = { width: 3, height: 1, data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 230, 230, 230, 255]) };
		const k = knockOutWhite(p);
		expect([k.data[3], k.data[7]]).toEqual([0, 255]);
		expect(k.data[11]).toBeGreaterThan(0);
		expect(k.data[11]).toBeLessThan(255);
		expect(inkBounds(k)).toEqual({ x: 1, y: 0, w: 2, h: 1 });
	});
});
