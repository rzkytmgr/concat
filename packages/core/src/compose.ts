import type { Pixels } from './image.js';

export function crop(p: Pixels, x: number, y: number, w: number, h: number): Pixels {
	x = Math.max(0, Math.round(x));
	y = Math.max(0, Math.round(y));
	w = Math.max(1, Math.min(Math.round(w), p.width - x));
	h = Math.max(1, Math.min(Math.round(h), p.height - y));
	const src = new Uint32Array(p.data.buffer, p.data.byteOffset, p.width * p.height);
	const out = new Uint8ClampedArray(w * h * 4);
	const dst = new Uint32Array(out.buffer);
	for (let row = 0; row < h; row++) dst.set(src.subarray((y + row) * p.width + x, (y + row) * p.width + x + w), row * w);
	return { width: w, height: h, data: out };
}

export function composite(base: Pixels, top: Pixels, dx: number, dy: number, opacity = 1): Pixels {
	dx = Math.round(dx);
	dy = Math.round(dy);
	const b = base.data;
	const t = top.data;
	const x0 = Math.max(0, dx), y0 = Math.max(0, dy);
	const x1 = Math.min(base.width, dx + top.width), y1 = Math.min(base.height, dy + top.height);
	for (let y = y0; y < y1; y++) {
		for (let x = x0; x < x1; x++) {
			const ti = ((y - dy) * top.width + (x - dx)) * 4;
			const sa = (t[ti + 3] / 255) * opacity;
			if (sa <= 0) continue;
			const bi = (y * base.width + x) * 4;
			const ba = b[bi + 3] / 255;
			const oa = sa + ba * (1 - sa);
			for (let c = 0; c < 3; c++) b[bi + c] = Math.round((t[ti + c] * sa + b[bi + c] * ba * (1 - sa)) / oa);
			b[bi + 3] = Math.round(oa * 255);
		}
	}
	return base;
}

export interface Stroke {
	points: [number, number][];
	width: number;
}

export function drawStrokes(width: number, height: number, strokes: Stroke[], color: [number, number, number]): Pixels {
	const cover = new Float32Array(width * height);
	for (const s of strokes) {
		const r = Math.max(0.5, s.width / 2);
		const pts = s.points.length === 1 ? [s.points[0], s.points[0]] : s.points;
		for (let i = 1; i < pts.length; i++) {
			const [ax, ay] = pts[i - 1];
			const [bx, by] = pts[i];
			const minX = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1));
			const maxX = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + r + 1));
			const minY = Math.max(0, Math.floor(Math.min(ay, by) - r - 1));
			const maxY = Math.min(height - 1, Math.ceil(Math.max(ay, by) + r + 1));
			const vx = bx - ax, vy = by - ay;
			const len2 = vx * vx + vy * vy;
			for (let y = minY; y <= maxY; y++) {
				for (let x = minX; x <= maxX; x++) {
					const px = x + 0.5 - ax, py = y + 0.5 - ay;
					const tt = len2 ? Math.max(0, Math.min(1, (px * vx + py * vy) / len2)) : 0;
					const d = Math.hypot(px - tt * vx, py - tt * vy);
					const c = Math.max(0, Math.min(1, r + 0.5 - d));
					const k = y * width + x;
					if (c > cover[k]) cover[k] = c;
				}
			}
		}
	}
	const data = new Uint8ClampedArray(width * height * 4);
	for (let k = 0; k < cover.length; k++) {
		if (!cover[k]) continue;
		data[k * 4] = color[0];
		data[k * 4 + 1] = color[1];
		data[k * 4 + 2] = color[2];
		data[k * 4 + 3] = Math.round(cover[k] * 255);
	}
	return { width, height, data };
}

export type Anchor = 'tl' | 't' | 'tr' | 'l' | 'c' | 'r' | 'bl' | 'b' | 'br';

export function placements(w: number, h: number, tw: number, th: number, opts: { anchor: Anchor; margin: number; tile?: boolean; gap?: number }): [number, number][] {
	if (opts.tile) {
		const gap = Math.max(0, opts.gap ?? 0);
		const sx = tw + gap;
		const sy = th + gap;
		const out: [number, number][] = [];
		for (let row = 0, y = -th / 2; y < h; row++, y += sy) {
			for (let x = (row % 2 ? -sx / 2 : 0) - tw / 2; x < w; x += sx) out.push([Math.round(x), Math.round(y)]);
		}
		return out;
	}
	const m = opts.margin;
	const col = opts.anchor.includes('l') ? 0 : opts.anchor.includes('r') ? 2 : 1;
	const row = opts.anchor.startsWith('t') ? 0 : opts.anchor.startsWith('b') ? 2 : 1;
	const x = col === 0 ? m : col === 2 ? w - tw - m : (w - tw) / 2;
	const y = row === 0 ? m : row === 2 ? h - th - m : (h - th) / 2;
	return [[Math.round(x), Math.round(y)]];
}

export const transformOrientation = { cw: 6, ccw: 8, half: 3, flipH: 2, flipV: 4 } as const;

export function inkBounds(p: Pixels): { x: number; y: number; w: number; h: number } | null {
	let x0 = p.width, y0 = p.height, x1 = -1, y1 = -1;
	for (let y = 0; y < p.height; y++)
		for (let x = 0; x < p.width; x++)
			if (p.data[(y * p.width + x) * 4 + 3]) {
				if (x < x0) x0 = x;
				if (x > x1) x1 = x;
				if (y < y0) y0 = y;
				if (y > y1) y1 = y;
			}
	return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function knockOutWhite(p: Pixels, threshold = 200): Pixels {
	const d = p.data.slice();
	for (let i = 0; i < d.length; i += 4) {
		const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
		if (lum >= 250) d[i + 3] = 0;
		else if (lum > threshold) d[i + 3] = Math.round(d[i + 3] * (250 - lum) / (250 - threshold));
	}
	return { width: p.width, height: p.height, data: d };
}
