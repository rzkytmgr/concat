import { bytesToBase64, bytesToHex } from './encoding';

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(n);
	for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
	return out;
}

export function randomInt(max: number): number {
	if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) throw new RangeError('max must be 1..2^32');
	const limit = 2 ** 32 - (2 ** 32 % max);
	const buf = new Uint32Array(1);
	for (;;) {
		crypto.getRandomValues(buf);
		if (buf[0] < limit) return buf[0] % max;
	}
}

function formatUuid(b: Uint8Array): string {
	const h = bytesToHex(b);
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function uuidV4(): string {
	const b = randomBytes(16);
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	return formatUuid(b);
}

export function uuidV7(now: number = Date.now()): string {
	const b = randomBytes(16);
	let ms = now;
	for (let i = 5; i >= 0; i--) {
		b[i] = ms % 256;
		ms = Math.floor(ms / 256);
	}
	b[6] = (b[6] & 0x0f) | 0x70;
	b[8] = (b[8] & 0x3f) | 0x80;
	return formatUuid(b);
}

export interface UuidInfo {
	canonical: string;
	version: number;
	variant: 'NCS' | 'RFC 9562' | 'Microsoft' | 'Reserved';
	timestamp?: Date;
	special?: 'nil' | 'max';
}

export function inspectUuid(input: string): UuidInfo {
	const hex = input
		.trim()
		.replace(/^urn:uuid:/i, '')
		.replace(/^\{|\}$/g, '')
		.replace(/-/g, '')
		.toLowerCase();
	if (!/^[0-9a-f]{32}$/.test(hex)) {
		throw new Error('A UUID is 32 hex digits, usually written as 8-4-4-4-12.');
	}
	const canonical = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
	if (/^0+$/.test(hex)) return { canonical, version: 0, variant: 'NCS', special: 'nil' };
	if (/^f+$/.test(hex)) return { canonical, version: 15, variant: 'Reserved', special: 'max' };

	const version = parseInt(hex[12], 16);
	const v = parseInt(hex[16], 16);
	const variant = v < 8 ? 'NCS' : v < 12 ? 'RFC 9562' : v < 14 ? 'Microsoft' : 'Reserved';

	let timestamp: Date | undefined;
	if (variant === 'RFC 9562') {
		if (version === 7) {
			timestamp = new Date(parseInt(hex.slice(0, 12), 16));
		} else if (version === 1 || version === 6) {
			const ticks =
				version === 1
					? BigInt('0x' + hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8))
					: BigInt('0x' + hex.slice(0, 12) + hex.slice(13, 16));
			const unixMs = Number((ticks - 122192928000000000n) / 10000n);
			timestamp = new Date(unixMs);
		}
	}
	return { canonical, version, variant, timestamp };
}

export const charsets = {
	lower: 'abcdefghijklmnopqrstuvwxyz',
	upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
	digits: '0123456789',
	symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~'
} as const;

export type CharsetName = keyof typeof charsets;

const AMBIGUOUS = /[Il1O0o]/g;

export interface PasswordOptions {
	length: number;
	sets: CharsetName[];
	avoidAmbiguous?: boolean;
}

function poolsFor({ sets, avoidAmbiguous }: PasswordOptions): string[] {
	return sets.map((s) => (avoidAmbiguous ? charsets[s].replace(AMBIGUOUS, '') : charsets[s]));
}

export function generatePassword(opts: PasswordOptions): string {
	const pools = poolsFor(opts);
	if (pools.length === 0) throw new Error('Pick at least one kind of character.');
	if (opts.length < pools.length) throw new Error(`Length must be at least ${pools.length} to fit every selected kind.`);
	const all = pools.join('');
	for (;;) {
		let pw = '';
		for (let i = 0; i < opts.length; i++) pw += all[randomInt(all.length)];
		if (pools.every((p) => [...pw].some((c) => p.includes(c)))) return pw;
	}
}

export function passwordEntropy(opts: PasswordOptions): number {
	const size = poolsFor(opts).join('').length;
	return size > 0 ? opts.length * Math.log2(size) : 0;
}

export type TokenFormat = 'hex' | 'base64url';

export function generateToken(bytes: number, format: TokenFormat): string {
	const b = randomBytes(bytes);
	return format === 'hex' ? bytesToHex(b) : bytesToBase64(b, { urlSafe: true });
}

export const alphabets = {
	base62: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
	crockford: '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
	nanoid: 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'
} as const;

export function randomString(alphabet: string, length: number): string {
	let s = '';
	for (let i = 0; i < length; i++) s += alphabet[randomInt(alphabet.length)];
	return s;
}

let crcTable: Uint32Array | undefined;
export function crc32(bytes: Uint8Array): number {
	if (!crcTable) {
		crcTable = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			crcTable[n] = c >>> 0;
		}
	}
	let c = 0xffffffff;
	for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

function toBase62(n: number, width: number): string {
	let s = '';
	for (let i = 0; i < width; i++) {
		s = alphabets.base62[n % 62] + s;
		n = Math.floor(n / 62);
	}
	return s;
}

export type KeyEncoding = 'base62' | 'hex' | 'base64url' | 'crockford';

export interface ApiKeyOptions {
	prefix?: string;
	bits: number;
	encoding: KeyEncoding;
	checksum?: boolean;
}

const bitsPerChar: Record<KeyEncoding, number> = { base62: Math.log2(62), hex: 4, base64url: 6, crockford: 5 };

export function apiKey({ prefix = '', bits, encoding, checksum = false }: ApiKeyOptions): string {
	if (prefix && !/^[A-Za-z0-9_-]+$/.test(prefix)) throw new Error('Keep the prefix to letters, digits, _ and -.');
	const chars = Math.ceil(bits / bitsPerChar[encoding]);
	const body =
		encoding === 'base62'
			? randomString(alphabets.base62, chars)
			: encoding === 'crockford'
				? randomString(alphabets.crockford, chars)
				: encoding === 'hex'
					? randomString('0123456789abcdef', chars)
					: randomString('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', chars);
	const key = prefix + body;
	return checksum ? key + toBase62(crc32(new TextEncoder().encode(key)), 6) : key;
}

export function verifyApiKeyChecksum(key: string): boolean {
	if (key.length < 7) return false;
	const body = key.slice(0, -6);
	return toBase62(crc32(new TextEncoder().encode(body)), 6) === key.slice(-6);
}

export function ulid(now: number = Date.now()): string {
	let t = '';
	let ms = now;
	for (let i = 0; i < 10; i++) {
		t = alphabets.crockford[ms % 32] + t;
		ms = Math.floor(ms / 32);
	}
	return t + randomString(alphabets.crockford, 16);
}

export function nanoid(length = 21): string {
	return randomString(alphabets.nanoid, length);
}
