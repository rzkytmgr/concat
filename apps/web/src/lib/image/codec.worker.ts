///         < reference lib = "webworker" />
import {
	applyOrientation, comparePixels, decodeBmp, decodeDib, readIco, readMetadata, setIcc, sniff, webpInfo,
	type Pixels
} from '@concat/core';
import type { Decoded, EncodeOptions, Encoded } from './types';

type Req =
	| { id: number; op: 'decode'; bytes: Uint8Array; icoIndex?: number }
	| { id: number; op: 'encode'; pixels: Pixels; options: EncodeOptions; icc: Uint8Array | null }
	| { id: number; op: 'resize'; pixels: Pixels; width: number; height: number };

const toImageData = (p: Pixels) => new ImageData(new Uint8ClampedArray(p.data.buffer, p.data.byteOffset, p.width * p.height * 4), p.width, p.height);
const fromImageData = (d: ImageData): Pixels => ({ width: d.width, height: d.height, data: new Uint8ClampedArray(d.data.buffer, d.data.byteOffset, d.data.length) as Uint8ClampedArray<ArrayBuffer> });
const buf = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let heif: Promise<any> | undefined;
async function libheif() {
	heif ??= (async () => {
		const [{ default: factory }, { default: wasmUrl }] = await Promise.all([
			import('libheif-js/libheif-wasm/libheif.js'),
			import('libheif-js/libheif-wasm/libheif.wasm?url')
		]);
		const m = factory({ locateFile: () => wasmUrl });
		return m instanceof Promise ? await m : m.ready ? await m.ready : m;
	})();
	return heif;
}

async function decodeHeic(bytes: Uint8Array): Promise<{ pixels: Pixels; icc: Uint8Array | null }> {
	const lib = await libheif();
	const decoder = new lib.HeifDecoder();
	const images = decoder.decode(bytes);
	if (!images?.length) throw new Error('libheif couldn’t read this file');
	const img = images.find((i: { is_primary: () => boolean }) => i.is_primary()) ?? images[0];
	const width = img.get_width();
	const height = img.get_height();
	const target = { width, height, data: new Uint8ClampedArray(width * height * 4) };
	await new Promise<void>((resolve, reject) => img.display(target, (r: unknown) => (r ? resolve() : reject(new Error('HEIC decoding failed')))));
	let icc: Uint8Array | null = null;
	try {
		const size = lib._heif_image_handle_get_raw_color_profile_size(img.handle);
		if (size > 0) {
			const ptr = lib._malloc(size);
			const err = lib._malloc(16);
			lib._heif_image_handle_get_raw_color_profile(err, img.handle, ptr);
			icc = lib.HEAPU8.slice(ptr, ptr + size);
			lib._free(ptr);
			lib._free(err);
		}
	} catch {
		icc = null;
	}
	images.forEach((i: { free: () => void }) => i.free?.());
	return { pixels: target as Pixels, icc };
}

async function decode(bytes: Uint8Array, icoIndex = -1): Promise<Decoded> {
	const format = sniff(bytes);
	if (!format) throw new Error('This isn’t an image format the tool knows.');
	let pixels: Pixels;
	let icc: Uint8Array | null = null;
	let exif: Uint8Array | null = null;
	let orientation = 1;
	if (format === 'jpeg' || format === 'png' || format === 'webp') {
		const meta = readMetadata(bytes);
		icc = meta.icc;
		exif = meta.exif;
		orientation = meta.orientation;
	}
	switch (format) {
		case 'jpeg': {
			const { default: d } = await import('@jsquash/jpeg/decode.js');
			pixels = fromImageData(await d(buf(bytes), { preserveOrientation: false }));
			break;
		}
		case 'png': {
			const { default: d } = await import('@jsquash/png/decode.js');
			pixels = fromImageData(await d(buf(bytes)));
			break;
		}
		case 'webp': {
			if (webpInfo(bytes).animated) throw new Error('Animated WebP isn’t supported: only still images.');
			const { default: d } = await import('@jsquash/webp/decode.js');
			pixels = fromImageData(await d(buf(bytes)));
			break;
		}
		case 'avif': {
			const { default: d } = await import('@jsquash/avif/decode.js');
			const r = await d(buf(bytes));
			if (!r) throw new Error('This AVIF file couldn’t be decoded.');
			pixels = fromImageData(r as ImageData);
			break;
		}
		case 'heic': {
			({ pixels, icc } = await decodeHeic(bytes));
			break;
		}
		case 'bmp':
			pixels = decodeBmp(bytes);
			break;
		case 'ico': {
			const entries = readIco(bytes);
			const e = icoIndex >= 0 ? entries[icoIndex] : entries.reduce((a, c) => (c.width * c.height > a.width * a.height || (c.width === a.width && c.bpp > a.bpp) ? c : a));
			if (!e) throw new Error('That icon size doesn’t exist in the file.');
			if (e.format === 'png') return decode(e.data);
			pixels = decodeDib(e.data, 0, { ico: true });
			break;
		}
		default:
			throw new Error(`${format.toUpperCase()} files can’t be opened here yet.`);
	}
	pixels = applyOrientation(pixels, orientation);
	return { ...pixels, format, icc, exif, orientation };
}

async function encodeRaw(p: Pixels, o: EncodeOptions): Promise<ArrayBuffer> {
	const img = toImageData(p);
	switch (o.format) {
		case 'jpeg': {
			const { default: e } = await import('@jsquash/jpeg/encode.js');
			return e(img, { quality: o.quality, progressive: true, auto_subsample: !o.fullChroma, chroma_subsample: o.fullChroma ? 1 : 2 });
		}
		case 'png': {
			const { default: e } = await import('@jsquash/oxipng/optimise.js');
			return e(img, { level: o.effort, interlace: false, optimiseAlpha: false });
		}
		case 'webp': {
			const { default: e } = await import('@jsquash/webp/encode.js');
			return o.lossless ? e(img, { lossless: 1, exact: 1, quality: 100, method: 4 }) : e(img, { quality: o.quality, method: 4 });
		}
		case 'avif': {
			const { default: e } = await import('@jsquash/avif/encode.js');
			return e(img, o.lossless ? { lossless: true, speed: o.effort } : { quality: o.quality, speed: o.effort });
		}
	}
}

async function encode(p: Pixels, o: EncodeOptions, icc: Uint8Array | null): Promise<Encoded> {
	let bytes = new Uint8Array(await encodeRaw(p, o));
	if (icc && o.format !== 'avif') bytes = setIcc(bytes, icc);
	let check = null;
	if (o.format === 'png' || o.lossless) check = comparePixels(p, await decode(bytes));
	return { bytes, check };
}

async function resize(p: Pixels, width: number, height: number): Promise<Pixels> {
	const { default: r } = await import('@jsquash/resize');
	return fromImageData(await r(toImageData(p), { width, height, method: 'lanczos3', premultiply: true, linearRGB: true, fitMethod: 'stretch' }));
}

self.onmessage = async (e: MessageEvent<Req>) => {
	const req = e.data;
	try {
		let result: Decoded | Encoded | Pixels;
		if (req.op === 'decode') result = await decode(req.bytes, req.icoIndex);
		else if (req.op === 'encode') result = await encode(req.pixels, req.options, req.icc);
		else result = await resize(req.pixels, req.width, req.height);
		const transfer = 'data' in result ? [result.data.buffer] : [result.bytes.buffer];
		self.postMessage({ id: req.id, ok: true, result }, { transfer });
	} catch (err) {
		self.postMessage({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) });
	}
};
