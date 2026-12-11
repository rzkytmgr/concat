import { exifWithOrientation, scrubGps, setExif, type ImageFormat, type Pixels } from '@concat/core';
import { encodeImage } from './client';
import type { Decoded, EncodeOptions, Encoded, OutFormat } from './types';

export type OutChoice = OutFormat | 'same';

export const defaultOptions = (): EncodeOptions => ({ format: 'jpeg', quality: 80, lossless: false, fullChroma: false, effort: 2 });

export function sameAs(f: ImageFormat): OutFormat {
	if (f === 'jpeg' || f === 'png' || f === 'webp' || f === 'avif') return f;
	return f === 'heic' ? 'jpeg' : 'png';
}

export interface FinishOptions {
	keepIcc: boolean;
	keepExif: boolean;
}

export async function finish(src: Decoded, pixels: Pixels, options: EncodeOptions, keep: FinishOptions): Promise<Encoded> {
	const out = await encodeImage(pixels, options, keep.keepIcc ? src.icc : null);
	if (keep.keepExif && src.exif && options.format !== 'avif') {
		try {
			out.bytes = setExif(out.bytes, scrubGps(exifWithOrientation(src.exif, 1)));
		} catch {
		}
	}
	return out;
}

export const blobOf = (bytes: Uint8Array<ArrayBuffer>, format: OutFormat) =>
	new Blob([bytes], { type: { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' }[format] });

export const displayable = (f: ImageFormat) => f !== 'heic' && f !== 'tiff';

export function resolve(choice: OutChoice, from: ImageFormat, o: EncodeOptions): EncodeOptions {
	const format = choice === 'same' ? sameAs(from) : choice;
	let effort = o.effort;
	if (choice === 'same') effort = format === 'avif' ? 6 : 2;
	return { ...o, format, effort, lossless: format === 'png' ? true : format === 'jpeg' ? false : o.lossless };
}
