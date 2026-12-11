import { gunzipSync, gzipSync, unzipSync, zipSync, type Zippable } from 'fflate';

export interface FileEntry {
	name: string;
	data: Uint8Array;
	mtime?: number;
}

export type ArchiveKind = 'zip' | 'tar' | 'tar.gz' | 'gz';

export interface ArchiveListing {
	kind: ArchiveKind;
	files: FileEntry[];
	skipped: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export function cleanPath(path: string): string {
	return path
		.replace(/\\/g, '/')
		.split('/')
		.filter((p) => p && p !== '.' && p !== '..')
		.join('/');
}

export function uniqueNames(names: string[]): string[] {
	const seen = new Set<string>();
	return names.map((raw) => {
		let name = raw;
		const dot = raw.lastIndexOf('.');
		const slash = raw.lastIndexOf('/');
		const stem = dot > slash + 1 ? raw.slice(0, dot) : raw;
		const ext = dot > slash + 1 ? raw.slice(dot) : '';
		for (let n = 2; seen.has(name); n++) name = `${stem} (${n})${ext}`;
		seen.add(name);
		return name;
	});
}

function octal(value: number, width: number): string {
	return value.toString(8).padStart(width - 1, '0') + '\0';
}

function header(name: string, size: number, mtime: number, type: string, prefix = ''): Uint8Array {
	const h = new Uint8Array(512);
	const put = (s: string | Uint8Array, at: number, max: number) => h.set((typeof s === 'string' ? enc.encode(s) : s).subarray(0, max), at);
	put(name, 0, 100);
	put(octal(0o644, 8), 100, 8);
	put(octal(0, 8), 108, 8);
	put(octal(0, 8), 116, 8);
	put(octal(size, 12), 124, 12);
	put(octal(Math.floor(mtime / 1000), 12), 136, 12);
	put('        ', 148, 8);
	put(type, 156, 1);
	put('ustar\0', 257, 6);
	put('00', 263, 2);
	put(prefix, 345, 155);
	let sum = 0;
	for (const b of h) sum += b;
	put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
	return h;
}

function splitUstar(path: string): [string, string] | null {
	const bytes = enc.encode(path).length;
	if (bytes <= 100) return [path, ''];
	for (let i = path.indexOf('/'); i > 0; i = path.indexOf('/', i + 1)) {
		const prefix = path.slice(0, i);
		const name = path.slice(i + 1);
		if (enc.encode(prefix).length <= 155 && enc.encode(name).length <= 100) return [name, prefix];
	}
	return null;
}

function paxRecord(key: string, value: string): string {
	const body = enc.encode(` ${key}=${value}\n`).length;
	let len = body + 1;
	while (body + String(len).length !== len) len = body + String(len).length;
	return `${len} ${key}=${value}\n`;
}

const pad512 = (n: number) => (512 - (n % 512)) % 512;

export function writeTar(entries: FileEntry[]): Uint8Array {
	const parts: Uint8Array[] = [];
	for (const e of entries) {
		const path = cleanPath(e.name);
		const mtime = e.mtime ?? Date.now();
		const split = splitUstar(path);
		if (split) {
			parts.push(header(split[0], e.data.length, mtime, '0', split[1]));
		} else {
			const pax = enc.encode(paxRecord('path', path));
			parts.push(header('PaxHeader', pax.length, mtime, 'x'), pax, new Uint8Array(pad512(pax.length)));
			parts.push(header(path.slice(-100), e.data.length, mtime, '0'));
		}
		parts.push(e.data, new Uint8Array(pad512(e.data.length)));
	}
	parts.push(new Uint8Array(1024));
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
}

function str(b: Uint8Array, at: number, len: number): string {
	const s = b.subarray(at, at + len);
	const end = s.indexOf(0);
	return dec.decode(end === -1 ? s : s.subarray(0, end));
}

function num(b: Uint8Array, at: number, len: number): number {
	if (b[at] & 0x80) {
		let v = 0;
		for (let i = at + 1; i < at + len; i++) v = v * 256 + b[i];
		return v;
	}
	const s = str(b, at, len).trim();
	return s ? parseInt(s, 8) : 0;
}

function validHeader(b: Uint8Array, at: number): boolean {
	if (at + 512 > b.length) return false;
	const stored = num(b, at + 148, 8);
	let sum = 0;
	for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : b[at + i];
	return sum === stored;
}

export function isTar(b: Uint8Array): boolean {
	return b.length >= 512 && (str(b, 257, 5) === 'ustar' || validHeader(b, 0));
}

export function readTar(b: Uint8Array): { files: FileEntry[]; skipped: number } {
	const files: FileEntry[] = [];
	let skipped = 0;
	let at = 0;
	let longName: string | null = null;
	let paxPath: string | null = null;
	while (at + 512 <= b.length) {
		if (b.subarray(at, at + 512).every((x) => x === 0)) break;
		const h = at;
		if (!validHeader(b, h)) throw new Error('This tar file is damaged: a header checksum does not match.');
		const size = num(b, at + 124, 12);
		const type = String.fromCharCode(b[at + 156] || 48);
		const mtime = num(b, at + 136, 12) * 1000;
		const body = at + 512;
		if (body + size > b.length) throw new Error('This tar file ends early; it may be cut off.');
		const data = b.subarray(body, body + size);
		at = body + size + pad512(size);
		if (type === 'L') {
			longName = str(data, 0, data.length);
			continue;
		}
		if (type === 'x') {
			for (const line of dec.decode(data).split('\n')) {
				const m = /^\d+ path=(.*)$/.exec(line);
				if (m) paxPath = m[1];
			}
			continue;
		}
		if (type === 'g') continue;
		const posix = str(b, h + 257, 6) === 'ustar' && b[h + 262] === 0;
		const prefix = posix ? str(b, h + 345, 155) : '';
		const base = str(b, h, 100);
		const name = paxPath ?? longName ?? (prefix ? `${prefix}/${base}` : base);
		longName = paxPath = null;
		if (type === '0' || type === '7') {
			const clean = cleanPath(name);
			if (clean) files.push({ name: clean, data: data.slice(), mtime });
		} else if (type !== '5') {
			skipped++;
		}
	}
	return { files, skipped };
}

export function detectArchive(b: Uint8Array): ArchiveKind | null {
	if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5) && (b[3] === 4 || b[3] === 6)) return 'zip';
	if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b) return 'gz';
	if (isTar(b)) return 'tar';
	return null;
}

export function gzipStoredName(b: Uint8Array): string | null {
	if (b.length < 10 || !(b[3] & 8)) return null;
	let at = 10;
	if (b[3] & 4) at += 2 + (b[10] | (b[11] << 8));
	const end = b.indexOf(0, at);
	if (end <= at) return null;
	const name = cleanPath(new TextDecoder('latin1').decode(b.subarray(at, end))).split('/').pop();
	return name || null;
}

export function gzipName(name: string): string {
	return /\.tgz$/i.test(name) ? name.replace(/\.tgz$/i, '.tar') : name.replace(/\.gz$/i, '') || 'file';
}

export function openArchive(bytes: Uint8Array, name = 'archive'): ArchiveListing {
	const kind = detectArchive(bytes);
	if (kind === 'zip') {
		let raw: Record<string, Uint8Array>;
		try {
			raw = unzipSync(bytes);
		} catch (e) {
			const msg = e instanceof Error ? e.message : String(e);
			if (/compression|encrypt/i.test(msg)) throw new Error('This zip uses encryption or a compression method this tool can’t read (only “stored” and “deflate” are supported).');
			throw new Error('This zip file is damaged or incomplete.');
		}
		const files: FileEntry[] = [];
		let skipped = 0;
		for (const [path, data] of Object.entries(raw)) {
			if (path.endsWith('/')) continue;
			const clean = cleanPath(path);
			if (clean) files.push({ name: clean, data });
			else skipped++;
		}
		return { kind, files, skipped };
	}
	if (kind === 'gz') {
		let inner: Uint8Array;
		try {
			inner = gunzipSync(bytes);
		} catch {
			throw new Error('This gzip file is damaged or incomplete.');
		}
		if (isTar(inner)) return { kind: 'tar.gz', ...readTar(inner) };
		return { kind: 'gz', files: [{ name: gzipStoredName(bytes) ?? gzipName(name.split('/').pop() ?? name), data: inner }], skipped: 0 };
	}
	if (kind === 'tar') return { kind, ...readTar(bytes) };
	throw new Error('This doesn’t look like a zip, tar, tar.gz or gz file.');
}

export function makeArchive(entries: FileEntry[], kind: ArchiveKind, level: 0 | 1 | 6 | 9 = 6): Uint8Array {
	const names = uniqueNames(entries.map((e) => cleanPath(e.name) || 'file'));
	const files = entries.map((e, i) => ({ ...e, name: names[i] }));
	if (kind === 'zip') {
		const tree: Zippable = {};
		for (const f of files) tree[f.name] = [f.data, { level, mtime: f.mtime ? new Date(f.mtime) : undefined }];
		return zipSync(tree);
	}
	if (kind === 'tar') return writeTar(files);
	if (kind === 'tar.gz') return gzipSync(writeTar(files), { level: level || 1 });
	if (files.length !== 1) throw new Error('A .gz file holds exactly one file. Use .tar.gz or .zip for several.');
	return gzipSync(files[0].data, { level: level || 1, filename: files[0].name.split('/').pop(), mtime: files[0].mtime });
}

export const archiveExt: Record<ArchiveKind, string> = { zip: '.zip', tar: '.tar', 'tar.gz': '.tar.gz', gz: '.gz' };

export interface PageRangeResult {
	groups: number[][];
	error?: string;
}

export function parsePageRanges(spec: string, count: number): PageRangeResult {
	const groups: number[][] = [];
	const parts = spec
		.split(/[,;\n]/)
		.map((p) => p.trim())
		.filter(Boolean);
	if (!parts.length) return { groups, error: 'Type the pages you want, e.g. 1-3, 5, 8-' };
	for (const part of parts) {
		const m = /^(\d+|last)?\s*(?:(-|–|to)\s*(\d+|last)?)?$/i.exec(part);
		if (!m || (!m[1] && !m[3] && !m[2])) return { groups, error: `“${part}” isn’t a page or a range. Use forms like 4, 2-6, 9- or -3.` };
		const read = (s: string | undefined, fallback: number) => (s === undefined ? fallback : /last/i.test(s) ? count : Number(s));
		const from = read(m[1], 1);
		const to = m[2] ? read(m[3], count) : from;
		if (from < 1 || to < 1) return { groups, error: 'Page numbers start at 1.' };
		if (from > count || to > count) return { groups, error: `“${part}” goes past the last page (${count}).` };
		const g: number[] = [];
		if (from <= to) for (let p = from; p <= to; p++) g.push(p);
		else for (let p = from; p >= to; p--) g.push(p);
		groups.push(g);
	}
	return { groups };
}

export function chunkPages(count: number, size: number): number[][] {
	const out: number[][] = [];
	const n = Math.max(1, Math.floor(size));
	for (let p = 1; p <= count; p += n) out.push(Array.from({ length: Math.min(n, count - p + 1) }, (_, i) => p + i));
	return out;
}

export function describePages(pages: number[]): string {
	if (!pages.length) return 'none';
	const runs: string[] = [];
	let start = pages[0];
	let prev = pages[0];
	for (const p of [...pages.slice(1), NaN]) {
		if (p === prev + 1) {
			prev = p;
			continue;
		}
		runs.push(start === prev ? `${start}` : `${start}-${prev}`);
		start = prev = p;
	}
	return runs.join(', ');
}
