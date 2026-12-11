import { encodePng, type Pixels } from '@concat/core';
import { decodeImage, readFile, resizeImage } from './client';
import type { Decoded } from './types';

export async function loadSource(file: File): Promise<Decoded> {
	return decodeImage(await readFile(file));
}

export async function previewUrl(p: Pixels, max = 1600): Promise<string> {
	const k = Math.min(1, max / Math.max(p.width, p.height));
	const small = k < 1 ? await resizeImage(p, Math.max(1, Math.round(p.width * k)), Math.max(1, Math.round(p.height * k))) : p;
	return URL.createObjectURL(new Blob([encodePng(small, 1)], { type: 'image/png' }));
}

export const copyPixels = (p: Pixels): Pixels => ({ width: p.width, height: p.height, data: p.data.slice() });

export interface TextStyle {
	text: string;
	family: string;
	size: number;
	bold: boolean;
	italic?: boolean;
	color: string;
	rotate: number;
}

export function renderText(s: TextStyle): Pixels {
	const lines = s.text.split('\n');
	const font = `${s.italic ? 'italic ' : ''}${s.bold ? '700' : '400'} ${Math.max(4, Math.round(s.size))}px ${s.family}`;
	const probe = new OffscreenCanvas(1, 1).getContext('2d')!;
	probe.font = font;
	const lineH = Math.ceil(s.size * 1.25);
	const textW = Math.ceil(Math.max(1, ...lines.map((l) => probe.measureText(l).width)));
	const textH = lineH * lines.length;
	const a = (s.rotate * Math.PI) / 180;
	const pad = Math.ceil(s.size * 0.3);
	const w = Math.ceil(Math.abs(textW * Math.cos(a)) + Math.abs(textH * Math.sin(a))) + pad * 2;
	const h = Math.ceil(Math.abs(textW * Math.sin(a)) + Math.abs(textH * Math.cos(a))) + pad * 2;
	const c = new OffscreenCanvas(w, h);
	const ctx = c.getContext('2d')!;
	ctx.font = font;
	ctx.fillStyle = s.color;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.translate(w / 2, h / 2);
	ctx.rotate(a);
	lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lineH));
	const d = ctx.getImageData(0, 0, w, h);
	return { width: w, height: h, data: new Uint8ClampedArray(d.data.buffer) as Uint8ClampedArray<ArrayBuffer> };
}
