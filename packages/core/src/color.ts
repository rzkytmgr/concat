
export interface Rgb {
	r: number;
	g: number;
	b: number;
	alpha: number;
}

export interface Oklch {
	l: number;
	c: number;
	h: number;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function num(s: string, percentScale: number): number {
	const t = s.trim();
	return t.endsWith('%') ? (parseFloat(t) / 100) * percentScale : parseFloat(t);
}

function hue(s: string): number {
	const t = s.trim().toLowerCase();
	const n = parseFloat(t);
	if (t.endsWith('turn')) return n * 360;
	if (t.endsWith('rad')) return (n * 180) / Math.PI;
	if (t.endsWith('grad')) return n * 0.9;
	return n;
}

function args(inner: string): { ch: string[]; alpha?: string } {
	const [main, slashAlpha] = inner.split('/');
	const ch = main.trim().split(/[\s,]+/).filter(Boolean);
	if (slashAlpha !== undefined) return { ch, alpha: slashAlpha.trim() };
	return ch.length === 4 ? { ch: ch.slice(0, 3), alpha: ch[3] } : { ch };
}

export function parseColor(input: string): Rgb {
	const s = input.trim().toLowerCase();
	const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
	if (hex) {
		let h = hex[1];
		if (h.length <= 4) h = [...h].map((c) => c + c).join('');
		const v = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
		return { r: v(0), g: v(2), b: v(4), alpha: h.length === 8 ? v(6) : 1 };
	}
	const fn = /^([a-z]+)\((.*)\)$/.exec(s);
	if (!fn) throw new Error('Use hex (#1e90ff), rgb(), hsl(), hwb(), oklch() or oklab().');
	const { ch, alpha } = args(fn[2]);
	if (ch.length !== 3) throw new Error(`${fn[1]}() needs three values.`);
	const a = alpha === undefined ? 1 : clamp01(num(alpha, 1));
	let rgb: Rgb;
	switch (fn[1]) {
		case 'rgb':
		case 'rgba':
			rgb = { r: num(ch[0], 255) / 255, g: num(ch[1], 255) / 255, b: num(ch[2], 255) / 255, alpha: a };
			break;
		case 'hsl':
		case 'hsla':
			rgb = { ...hslToRgb(hue(ch[0]), num(ch[1], 100) / 100, num(ch[2], 100) / 100), alpha: a };
			break;
		case 'hwb':
			rgb = { ...hwbToRgb(hue(ch[0]), num(ch[1], 100) / 100, num(ch[2], 100) / 100), alpha: a };
			break;
		case 'oklch':
			rgb = { ...oklchToRgb({ l: num(ch[0], 1), c: num(ch[1], 0.4), h: hue(ch[2]) }), alpha: a };
			break;
		case 'oklab':
			rgb = { ...oklabToRgb(num(ch[0], 1), num(ch[1], 0.4), num(ch[2], 0.4)), alpha: a };
			break;
		default:
			throw new Error(`“${fn[1]}()” isn't supported. Use rgb(), hsl(), hwb(), oklch() or oklab().`);
	}
	if ([rgb.r, rgb.g, rgb.b].some(Number.isNaN)) throw new Error('One of the values isn’t a number.');
	return rgb;
}

function hslToRgb(h: number, s: number, l: number) {
	const k = (n: number) => (n + h / 30) % 12;
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
	return { r: f(0), g: f(8), b: f(4) };
}

function hwbToRgb(h: number, w: number, bl: number) {
	if (w + bl >= 1) {
		const g = w / (w + bl);
		return { r: g, g, b: g };
	}
	const { r, g, b } = hslToRgb(h, 1, 0.5);
	const f = (c: number) => c * (1 - w - bl) + w;
	return { r: f(r), g: f(g), b: f(b) };
}

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	const d = max - min;
	if (d === 0) return { h: 0, s: 0, l };
	const s = d / (1 - Math.abs(2 * l - 1));
	const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: (h * 60 + 360) % 360, s, l };
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklab({ r, g, b }: Rgb) {
	const [lr, lg, lb] = [r, g, b].map(toLinear);
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
	return {
		L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
	};
}

function oklabToRgb(L: number, a: number, b: number) {
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return {
		r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
		g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
		b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
	};
}

export function rgbToOklch(rgb: Rgb): Oklch {
	const { L, a, b } = rgbToOklab(rgb);
	const c = Math.hypot(a, b);
	return { l: L, c, h: c < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

export function oklchToRgb({ l, c, h }: Oklch) {
	const rad = (h * Math.PI) / 180;
	return oklabToRgb(l, c * Math.cos(rad), c * Math.sin(rad));
}

const inGamut = ({ r, g, b }: { r: number; g: number; b: number }) =>
	[r, g, b].every((v) => v >= -1e-4 && v <= 1 + 1e-4);

export function oklchToRgbInGamut(c: Oklch): Rgb {
	let lo = 0;
	let hi = c.c;
	let rgb = oklchToRgb(c);
	if (!inGamut(rgb)) {
		for (let i = 0; i < 24; i++) {
			const mid = (lo + hi) / 2;
			if (inGamut(oklchToRgb({ ...c, c: mid }))) lo = mid;
			else hi = mid;
		}
		rgb = oklchToRgb({ ...c, c: lo });
	}
	return { r: clamp01(rgb.r), g: clamp01(rgb.g), b: clamp01(rgb.b), alpha: 1 };
}

const r2 = (n: number, d = 2) => Number(n.toFixed(d));
const byte = (c: number) => Math.round(clamp01(c) * 255);

export function toHex(c: Rgb, withAlpha = c.alpha < 1): string {
	const parts = [c.r, c.g, c.b, ...(withAlpha ? [c.alpha] : [])];
	return '#' + parts.map((v) => byte(v).toString(16).padStart(2, '0')).join('');
}

const alphaPart = (c: Rgb) => (c.alpha < 1 ? ` / ${r2(c.alpha)}` : '');

export function toRgbString(c: Rgb): string {
	return `rgb(${byte(c.r)} ${byte(c.g)} ${byte(c.b)}${alphaPart(c)})`;
}

export function toHslString(c: Rgb): string {
	const { h, s, l } = rgbToHsl(c);
	return `hsl(${r2(h, 1)} ${r2(s * 100, 1)}% ${r2(l * 100, 1)}%${alphaPart(c)})`;
}

export function toHwbString(c: Rgb): string {
	const { h } = rgbToHsl(c);
	const w = Math.min(c.r, c.g, c.b);
	const bl = 1 - Math.max(c.r, c.g, c.b);
	return `hwb(${r2(h, 1)} ${r2(w * 100, 1)}% ${r2(bl * 100, 1)}%${alphaPart(c)})`;
}

export function toOklchString(c: Rgb): string {
	const { l, c: ch, h } = rgbToOklch(c);
	return `oklch(${r2(l * 100, 1)}% ${r2(ch, 3)} ${r2(h, 1)}${alphaPart(c)})`;
}

export function toCmykString(c: Rgb): string {
	const k = 1 - Math.max(c.r, c.g, c.b);
	if (k >= 1) return 'cmyk(0% 0% 0% 100%)';
	const f = (v: number) => Math.round(((1 - v - k) / (1 - k)) * 100);
	return `cmyk(${f(c.r)}% ${f(c.g)}% ${f(c.b)}% ${Math.round(k * 100)}%)`;
}

export function luminance(c: Rgb): number {
	const [r, g, b] = [c.r, c.g, c.b].map(toLinear);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function blend(top: Rgb, bottom: Rgb): Rgb {
	const a = top.alpha;
	return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), alpha: 1 };
}

export function contrastRatio(fg: Rgb, bg: Rgb): number {
	const solidBg = { ...bg, alpha: 1 };
	const f = luminance(fg.alpha < 1 ? blend(fg, solidBg) : fg);
	const b = luminance(solidBg);
	return (Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05);
}

export function wcagLevels(ratio: number) {
	return {
		normalAA: ratio >= 4.5,
		normalAAA: ratio >= 7,
		largeAA: ratio >= 3,
		largeAAA: ratio >= 4.5,
		uiAA: ratio >= 3
	};
}

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const SCALE_L = [0.975, 0.935, 0.88, 0.81, 0.72, 0.63, 0.54, 0.46, 0.38, 0.3, 0.22];

export function colorScale(base: Rgb): { step: number; hex: string }[] {
	const { c, h } = rgbToOklch(base);
	return SCALE_STEPS.map((step, i) => {
		const l = SCALE_L[i];
		const ease = 1 - Math.abs(l - 0.6) / 0.6;
		return { step, hex: toHex(oklchToRgbInGamut({ l, c: c * (0.35 + 0.65 * ease), h })) };
	});
}

export type Harmony = 'complementary' | 'analogous' | 'triadic' | 'split' | 'tetradic' | 'monochrome';

export const harmonies: Record<Harmony, { name: string; offsets: number[] }> = {
	complementary: { name: 'Complementary', offsets: [0, 180] },
	analogous: { name: 'Analogous', offsets: [-30, 0, 30] },
	triadic: { name: 'Triadic', offsets: [0, 120, 240] },
	split: { name: 'Split complementary', offsets: [0, 150, 210] },
	tetradic: { name: 'Tetradic', offsets: [0, 90, 180, 270] },
	monochrome: { name: 'Monochrome', offsets: [0, 0, 0, 0, 0] }
};

export function harmony(base: Rgb, kind: Harmony): string[] {
	const o = rgbToOklch(base);
	if (kind === 'monochrome') {
		return [0.3, 0.45, o.l, 0.75, 0.9].map((l) => toHex(oklchToRgbInGamut({ ...o, l })));
	}
	return harmonies[kind].offsets.map((d) => toHex(oklchToRgbInGamut({ ...o, h: (o.h + d + 360) % 360 })));
}
