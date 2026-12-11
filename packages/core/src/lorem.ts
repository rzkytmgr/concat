import { cryptoRng, int, pick, type Rng } from './random';

const WORDS = `lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore
magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis
aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non
proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nunc gravida
nibh vel velit auctor aliquet aenean sollicitudin quis bibendum vulputate mauris pellentesque habitant morbi tristique
senectus netus malesuada fames ac turpis egestas integer feugiat scelerisque varius vitae sapien faucibus orci
porttitor viverra suspendisse potenti nullam facilisis massa cursus mattis molestie odio quam lacinia at augue
volutpat blandit cras semper sagittis purus maecenas ultricies mi eget mauris pharetra donec risus commodo arcu
dictum fusce placerat ornare praesent elementum`
	.split(/\s+/)
	.filter(Boolean);

const CLASSIC = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';

export type LoremUnit = 'paragraphs' | 'sentences' | 'words';

export interface LoremOptions {
	unit: LoremUnit;
	count: number;
	classicStart?: boolean;
	html?: boolean;
	rng?: Rng;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function words(rng: Rng, n: number): string[] {
	const out: string[] = [];
	for (let i = 0; i < n; i++) {
		let w = pick(rng, WORDS);
		while (w === out[out.length - 1]) w = pick(rng, WORDS);
		out.push(w);
	}
	return out;
}

function sentence(rng: Rng): string {
	const w = words(rng, int(rng, 6, 16));
	if (w.length > 9 && rng() < 0.5) w[int(rng, 3, w.length - 4)] += ',';
	return cap(w.join(' ')) + '.';
}

function paragraph(rng: Rng): string[] {
	return Array.from({ length: int(rng, 4, 7) }, () => sentence(rng));
}

export function lorem({ unit, count, classicStart = true, html = false, rng = cryptoRng }: LoremOptions): string {
	const n = Math.max(1, Math.min(Math.floor(count) || 1, unit === 'words' ? 10_000 : 500));

	if (unit === 'words') {
		const w = words(rng, n);
		if (classicStart) {
			const start = CLASSIC.replace(',', '').toLowerCase().split(' ');
			w.splice(0, Math.min(n, start.length), ...start.slice(0, n));
		}
		return cap(w.join(' '));
	}

	if (unit === 'sentences') {
		const s = Array.from({ length: n }, () => sentence(rng));
		if (classicStart) s[0] = CLASSIC + '.';
		return s.join(' ');
	}

	const paras = Array.from({ length: n }, () => paragraph(rng));
	if (classicStart) paras[0][0] = CLASSIC + '.';
	return paras.map((p) => (html ? `<p>${p.join(' ')}</p>` : p.join(' '))).join(html ? '\n' : '\n\n');
}
