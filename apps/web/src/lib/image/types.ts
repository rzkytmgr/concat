import type { ImageFormat, PixelCompare, Pixels } from '@concat/core';

export type OutFormat = 'jpeg' | 'png' | 'webp' | 'avif';

export interface EncodeOptions {
	format: OutFormat;
	quality: number;
	lossless: boolean;
	fullChroma: boolean;
	effort: number;
}

export interface Decoded extends Pixels {
	format: ImageFormat;
	icc: Uint8Array | null;
	exif: Uint8Array | null;
	orientation: number;
}

export interface Encoded {
	bytes: Uint8Array<ArrayBuffer>;
	check: PixelCompare | null;
}

export const outInfo: Record<OutFormat, { label: string; ext: string; mime: string; lossy: boolean; canLossless: boolean }> = {
	jpeg: { label: 'JPEG', ext: 'jpg', mime: 'image/jpeg', lossy: true, canLossless: false },
	png: { label: 'PNG', ext: 'png', mime: 'image/png', lossy: false, canLossless: true },
	webp: { label: 'WebP', ext: 'webp', mime: 'image/webp', lossy: true, canLossless: true },
	avif: { label: 'AVIF', ext: 'avif', mime: 'image/avif', lossy: true, canLossless: true }
};
