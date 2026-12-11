export interface ParsedUrl {
	href: string;
	protocol: string;
	username: string;
	password: string;
	hostname: string;
	port: string;
	defaultPort: boolean;
	pathname: string;
	segments: string[];
	params: [string, string][];
	hash: string;
	origin: string;
	assumedScheme: boolean;
	idn: string | null;
}

const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443', 'ws:': '80', 'wss:': '443', 'ftp:': '21' };

export function parseUrl(input: string): ParsedUrl {
	const raw = input.trim();
	if (!raw) throw new Error('Paste a URL.');
	let assumedScheme = false;
	let text = raw;
	if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) {
		if (/^\/\//.test(text)) text = `https:${text}`;
		else text = `https://${text}`;
		assumedScheme = true;
	}
	let u: URL;
	try {
		u = new URL(text);
	} catch {
		throw new Error('This isn’t a URL the browser can read. Check for spaces in the host or a missing “//”.');
	}
	if (/[\s%]/.test(u.hostname) || (/^[a-z]+:\/\/[^/?#]*\s/i.test(text))) {
		throw new Error('The host contains a space or a percent sign, which isn’t allowed in domain names.');
	}
	const decode = (s: string) => {
		try {
			return decodeURIComponent(s);
		} catch {
			return s;
		}
	};
	let idn: string | null = null;
	if (u.hostname.includes('xn--')) {
		const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^/:?#]+)/i.exec(raw);
		if (m && m[1].toLowerCase() !== u.hostname) idn = m[1];
	}
	return {
		href: u.href,
		protocol: u.protocol,
		username: decode(u.username),
		password: decode(u.password),
		hostname: u.hostname,
		port: u.port,
		defaultPort: !u.port || DEFAULT_PORTS[u.protocol] === u.port,
		pathname: u.pathname,
		segments: u.pathname.split('/').filter(Boolean).map(decode),
		params: [...u.searchParams.entries()],
		hash: u.hash ? decode(u.hash.slice(1)) : '',
		origin: u.origin,
		assumedScheme,
		idn
	};
}

export function withParams(href: string, params: [string, string][], hash?: string): string {
	const u = new URL(href);
	const sp = new URLSearchParams();
	for (const [k, v] of params) if (k !== '' || v !== '') sp.append(k, v);
	u.search = sp.toString();
	if (hash !== undefined) u.hash = hash ? `#${hash}` : '';
	return u.href;
}

export const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|gclsrc|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi|mkt_tok|ref_src|si)$/i;

export interface GradientStop {
	color: string;
	pos: number;
}

export interface Gradient {
	type: 'linear' | 'radial' | 'conic';
	angle: number;
	shape: 'circle' | 'ellipse';
	x: number;
	y: number;
	stops: GradientStop[];
	repeating?: boolean;
}

export function gradientCss(g: Gradient): string {
	const stops = [...g.stops]
		.sort((a, b) => a.pos - b.pos)
		.map((s) => `${s.color} ${Math.round(s.pos * 10) / 10}%`)
		.join(', ');
	const at = g.x === 50 && g.y === 50 ? '' : ` at ${g.x}% ${g.y}%`;
	const head =
		g.type === 'linear'
			? `${g.angle}deg`
			: g.type === 'radial'
				? `${g.shape}${at}`
				: `from ${g.angle}deg${at}`;
	return `${g.repeating ? 'repeating-' : ''}${g.type}-gradient(${head}, ${stops})`;
}

export interface Swatch {
	r: number;
	g: number;
	b: number;
	hex: string;
	share: number;
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0');

export function dominantColors(data: Uint8ClampedArray | Uint8Array, count = 6, maxSamples = 40_000): Swatch[] {
	const total = data.length / 4;
	const step = Math.max(1, Math.floor(total / maxSamples));
	const px: number[][] = [];
	for (let i = 0; i < total; i += step) {
		const o = i * 4;
		if (data[o + 3] < 128) continue;
		px.push([data[o], data[o + 1], data[o + 2]]);
	}
	if (!px.length) return [];
	let boxes: number[][][] = [px];
	const range = (box: number[][], c: number) => {
		let lo = 255;
		let hi = 0;
		for (const p of box) {
			if (p[c] < lo) lo = p[c];
			if (p[c] > hi) hi = p[c];
		}
		return hi - lo;
	};
	while (boxes.length < count) {
		let best = -1;
		let bestScore = 0;
		let bestChannel = 0;
		boxes.forEach((box, i) => {
			if (box.length < 2) return;
			for (let c = 0; c < 3; c++) {
				const score = range(box, c) * Math.sqrt(box.length);
				if (score > bestScore) {
					bestScore = score;
					best = i;
					bestChannel = c;
				}
			}
		});
		if (best < 0 || bestScore === 0) break;
		const box = boxes[best];
		const mean = box.reduce((s, p) => s + p[bestChannel], 0) / box.length;
		let lo = box.filter((p) => p[bestChannel] <= mean);
		let hi = box.filter((p) => p[bestChannel] > mean);
		if (!lo.length || !hi.length) {
			const sorted = [...box].sort((a, b) => a[bestChannel] - b[bestChannel]);
			lo = sorted.slice(0, sorted.length >> 1);
			hi = sorted.slice(sorted.length >> 1);
		}
		boxes = [...boxes.slice(0, best), lo, hi, ...boxes.slice(best + 1)];
	}
	const swatches = boxes.map((box) => {
		const sum = box.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]);
		const [r, g, b] = sum.map((v) => Math.round(v / box.length));
		return { r, g, b, hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`, share: box.length / px.length };
	});
	const merged: Swatch[] = [];
	for (const s of swatches.sort((a, b) => b.share - a.share)) {
		const near = merged.find((m) => Math.abs(m.r - s.r) + Math.abs(m.g - s.g) + Math.abs(m.b - s.b) < 24);
		if (near) near.share += s.share;
		else merged.push({ ...s });
	}
	return merged.sort((a, b) => b.share - a.share);
}
