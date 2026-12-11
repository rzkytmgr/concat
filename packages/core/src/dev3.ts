import { md5 as nobleMd5, sha1 } from '@noble/hashes/legacy.js';
import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js';
import { sha3_256 } from '@noble/hashes/sha3.js';
import { blake3 } from '@noble/hashes/blake3.js';

const DAY = 86_400_000;

export function parseLocalDateTime(s: string): number | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s.trim());
	if (!m) return null;
	const [y, mo, d, h = '0', mi = '0', se = '0'] = m.slice(1);
	const t = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se);
	const back = new Date(t);
	if (back.getUTCFullYear() !== +y || back.getUTCMonth() !== +mo - 1 || back.getUTCDate() !== +d) return null;
	return t;
}

function addMonthsUtc(t: number, months: number): number {
	const d = new Date(t);
	const y = d.getUTCFullYear();
	const m = d.getUTCMonth() + months;
	const target = new Date(Date.UTC(y, m, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()));
	const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
	target.setUTCDate(Math.min(d.getUTCDate(), last));
	return target.getTime();
}

export interface DateDiff {
	sign: 1 | -1;
	years: number;
	months: number;
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
	totalDays: number;
	totalWeeks: number;
	totalHours: number;
	totalMinutes: number;
	totalSeconds: number;
	weekdays: number;
	weekendDays: number;
}

export function countWeekdays(start: number, end: number): { weekdays: number; weekend: number } {
	const a = Math.floor(start / DAY);
	const b = Math.floor(end / DAY);
	const n = b - a;
	if (n <= 0) return { weekdays: 0, weekend: 0 };
	const full = Math.floor(n / 7);
	let weekdays = full * 5;
	const firstDow = new Date(a * DAY).getUTCDay();
	for (let i = 0; i < n % 7; i++) {
		const dow = (firstDow + full * 7 + i) % 7;
		if (dow !== 0 && dow !== 6) weekdays++;
	}
	return { weekdays, weekend: n - weekdays };
}

export function dateDiff(from: number, to: number, includeEnd = false): DateDiff {
	const sign: 1 | -1 = to < from ? -1 : 1;
	const a = Math.min(from, to);
	const b = Math.max(from, to) + (includeEnd ? DAY : 0);
	let months = 0;
	while (addMonthsUtc(a, months + 1) <= b) months++;
	const cursor = addMonthsUtc(a, months);
	const years = Math.floor(months / 12);
	let rest = b - cursor;
	const days = Math.floor(rest / DAY);
	rest -= days * DAY;
	const hours = Math.floor(rest / 3_600_000);
	rest -= hours * 3_600_000;
	const minutes = Math.floor(rest / 60_000);
	rest -= minutes * 60_000;
	const total = b - a;
	const wk = countWeekdays(a, b);
	return {
		sign,
		years,
		months: months % 12,
		days,
		hours,
		minutes,
		seconds: Math.floor(rest / 1000),
		totalDays: total / DAY,
		totalWeeks: total / DAY / 7,
		totalHours: total / 3_600_000,
		totalMinutes: total / 60_000,
		totalSeconds: total / 1000,
		weekdays: wk.weekdays,
		weekendDays: wk.weekend
	};
}

export interface DateShift {
	years?: number;
	months?: number;
	weeks?: number;
	days?: number;
	hours?: number;
	minutes?: number;
}

export function shiftDate(t: number, s: DateShift, businessDays = false): number {
	let r = addMonthsUtc(t, (s.years ?? 0) * 12 + (s.months ?? 0));
	if (businessDays) {
		let left = (s.weeks ?? 0) * 5 + (s.days ?? 0);
		const step = left < 0 ? -1 : 1;
		while (left !== 0) {
			r += step * DAY;
			const dow = new Date(r).getUTCDay();
			if (dow !== 0 && dow !== 6) left -= step;
		}
	} else {
		r += ((s.weeks ?? 0) * 7 + (s.days ?? 0)) * DAY;
	}
	return r + (s.hours ?? 0) * 3_600_000 + (s.minutes ?? 0) * 60_000;
}

export interface Unit {
	id: string;
	name: string;
	symbol: string;
	factor?: number;
	to?: (v: number) => number;
	from?: (v: number) => number;
}

export interface UnitCategory {
	id: string;
	name: string;
	units: Unit[];
}

const u = (id: string, name: string, symbol: string, factor: number): Unit => ({ id, name, symbol, factor });

export const unitCategories: UnitCategory[] = [
	{
		id: 'length',
		name: 'Length',
		units: [
			u('mm', 'Millimeter', 'mm', 0.001),
			u('cm', 'Centimeter', 'cm', 0.01),
			u('m', 'Meter', 'm', 1),
			u('km', 'Kilometer', 'km', 1000),
			u('in', 'Inch', 'in', 0.0254),
			u('ft', 'Foot', 'ft', 0.3048),
			u('yd', 'Yard', 'yd', 0.9144),
			u('mi', 'Mile', 'mi', 1609.344),
			u('nmi', 'Nautical mile', 'nmi', 1852),
			u('um', 'Micrometer', 'µm', 1e-6),
			u('nm', 'Nanometer', 'nm', 1e-9)
		]
	},
	{
		id: 'mass',
		name: 'Weight',
		units: [
			u('mg', 'Milligram', 'mg', 1e-6),
			u('g', 'Gram', 'g', 0.001),
			u('kg', 'Kilogram', 'kg', 1),
			u('t', 'Tonne', 't', 1000),
			u('oz', 'Ounce', 'oz', 0.028349523125),
			u('lb', 'Pound', 'lb', 0.45359237),
			u('st', 'Stone', 'st', 6.35029318),
			u('ton', 'US ton', 'ton', 907.18474)
		]
	},
	{
		id: 'temperature',
		name: 'Temperature',
		units: [
			{ id: 'c', name: 'Celsius', symbol: '°C', to: (v) => v + 273.15, from: (k) => k - 273.15 },
			{ id: 'f', name: 'Fahrenheit', symbol: '°F', to: (v) => ((v - 32) * 5) / 9 + 273.15, from: (k) => ((k - 273.15) * 9) / 5 + 32 },
			{ id: 'k', name: 'Kelvin', symbol: 'K', to: (v) => v, from: (k) => k }
		]
	},
	{
		id: 'data',
		name: 'Data',
		units: [
			u('bit', 'Bit', 'bit', 0.125),
			u('B', 'Byte', 'B', 1),
			u('kB', 'Kilobyte', 'kB', 1e3),
			u('MB', 'Megabyte', 'MB', 1e6),
			u('GB', 'Gigabyte', 'GB', 1e9),
			u('TB', 'Terabyte', 'TB', 1e12),
			u('KiB', 'Kibibyte', 'KiB', 1024),
			u('MiB', 'Mebibyte', 'MiB', 1024 ** 2),
			u('GiB', 'Gibibyte', 'GiB', 1024 ** 3),
			u('TiB', 'Tebibyte', 'TiB', 1024 ** 4),
			u('Mbit', 'Megabit', 'Mbit', 125_000),
			u('Gbit', 'Gigabit', 'Gbit', 125_000_000)
		]
	},
	{
		id: 'speed',
		name: 'Speed',
		units: [
			u('mps', 'Meters per second', 'm/s', 1),
			u('kmh', 'Kilometers per hour', 'km/h', 1000 / 3600),
			u('mph', 'Miles per hour', 'mph', 0.44704),
			u('kn', 'Knot', 'kn', 1852 / 3600),
			u('fps', 'Feet per second', 'ft/s', 0.3048)
		]
	},
	{
		id: 'time',
		name: 'Time',
		units: [
			u('ms', 'Millisecond', 'ms', 0.001),
			u('s', 'Second', 's', 1),
			u('min', 'Minute', 'min', 60),
			u('h', 'Hour', 'h', 3600),
			u('d', 'Day', 'd', 86400),
			u('wk', 'Week', 'wk', 604800),
			u('yr', 'Year (365.25 days)', 'yr', 31_557_600)
		]
	},
	{
		id: 'area',
		name: 'Area',
		units: [
			u('m2', 'Square meter', 'm²', 1),
			u('km2', 'Square kilometer', 'km²', 1e6),
			u('cm2', 'Square centimeter', 'cm²', 1e-4),
			u('ha', 'Hectare', 'ha', 1e4),
			u('ft2', 'Square foot', 'ft²', 0.09290304),
			u('in2', 'Square inch', 'in²', 0.00064516),
			u('ac', 'Acre', 'ac', 4046.8564224),
			u('mi2', 'Square mile', 'mi²', 2_589_988.110336)
		]
	},
	{
		id: 'volume',
		name: 'Volume',
		units: [
			u('ml', 'Milliliter', 'ml', 0.001),
			u('l', 'Liter', 'l', 1),
			u('m3', 'Cubic meter', 'm³', 1000),
			u('tsp', 'US teaspoon', 'tsp', 0.00492892159375),
			u('tbsp', 'US tablespoon', 'tbsp', 0.01478676478125),
			u('floz', 'US fluid ounce', 'fl oz', 0.0295735295625),
			u('cup', 'US cup', 'cup', 0.2365882365),
			u('gal', 'US gallon', 'gal', 3.785411784),
			u('ukgal', 'Imperial gallon', 'imp gal', 4.54609)
		]
	},
	{
		id: 'pressure',
		name: 'Pressure',
		units: [
			u('pa', 'Pascal', 'Pa', 1),
			u('kpa', 'Kilopascal', 'kPa', 1000),
			u('bar', 'Bar', 'bar', 100_000),
			u('atm', 'Atmosphere', 'atm', 101_325),
			u('psi', 'Pound per square inch', 'psi', 6894.757293168),
			u('mmhg', 'Millimeter of mercury', 'mmHg', 133.322387415)
		]
	},
	{
		id: 'energy',
		name: 'Energy',
		units: [
			u('j', 'Joule', 'J', 1),
			u('kj', 'Kilojoule', 'kJ', 1000),
			u('cal', 'Calorie', 'cal', 4.184),
			u('kcal', 'Kilocalorie', 'kcal', 4184),
			u('wh', 'Watt-hour', 'Wh', 3600),
			u('kwh', 'Kilowatt-hour', 'kWh', 3_600_000),
			u('btu', 'British thermal unit', 'BTU', 1055.05585262)
		]
	}
];

export function convertUnit(value: number, from: Unit, to: Unit): number {
	const base = from.to ? from.to(value) : value * from.factor!;
	return to.from ? to.from(base) : base / to.factor!;
}

export function formatNumber(n: number, digits = 10): string {
	if (!Number.isFinite(n)) return String(n);
	if (n === 0) return '0';
	const abs = Math.abs(n);
	if (abs >= 1e15 || abs < 1e-6) return n.toExponential(Math.min(digits - 1, 8)).replace(/\.?0+e/, 'e');
	return Number(n.toPrecision(digits)).toLocaleString('en-US', { maximumFractionDigits: 12, useGrouping: true });
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B32HEX = '0123456789ABCDEFGHIJKLMNOPQRSTUV';
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export type Base32Variant = 'rfc4648' | 'hex' | 'crockford';
const b32Alphabet = (v: Base32Variant) => (v === 'hex' ? B32HEX : v === 'crockford' ? CROCKFORD : B32);

export function base32Encode(bytes: Uint8Array, variant: Base32Variant = 'rfc4648', pad = true): string {
	const alpha = b32Alphabet(variant);
	let out = '';
	let buf = 0;
	let bits = 0;
	for (const b of bytes) {
		buf = (buf << 8) | b;
		bits += 8;
		while (bits >= 5) {
			out += alpha[(buf >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += alpha[(buf << (5 - bits)) & 31];
	if (pad && variant !== 'crockford') while (out.length % 8) out += '=';
	return out;
}

export function base32Decode(input: string, variant: Base32Variant = 'rfc4648'): Uint8Array {
	let s = input.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase();
	if (variant === 'crockford') s = s.replace(/O/g, '0').replace(/[IL]/g, '1');
	const alpha = b32Alphabet(variant);
	const out: number[] = [];
	let buf = 0;
	let bits = 0;
	for (const ch of s) {
		const v = alpha.indexOf(ch);
		if (v < 0) throw new Error(`"${ch}" is not a Base32 character${variant === 'rfc4648' ? ' (A–Z and 2–7)' : ''}.`);
		buf = ((buf << 5) | v) & 0xffff;
		bits += 5;
		if (bits >= 8) {
			out.push((buf >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	if ([1, 3, 6].includes(s.length % 8)) throw new Error('The Base32 text is cut short: its length is not possible.');
	return Uint8Array.from(out);
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function base58Encode(bytes: Uint8Array): string {
	let zeros = 0;
	while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
	let n = 0n;
	for (const b of bytes) n = (n << 8n) | BigInt(b);
	let out = '';
	while (n > 0n) {
		out = B58[Number(n % 58n)] + out;
		n /= 58n;
	}
	return '1'.repeat(zeros) + out;
}

export function base58Decode(input: string): Uint8Array {
	const s = input.trim();
	let zeros = 0;
	while (zeros < s.length && s[zeros] === '1') zeros++;
	let n = 0n;
	for (const ch of s) {
		const v = B58.indexOf(ch);
		if (v < 0) throw new Error(`"${ch}" is not a Base58 character${'0OIl'.includes(ch) ? ' (0, O, I and l are left out to avoid mix-ups)' : ''}.`);
		n = n * 58n + BigInt(v);
	}
	const bytes: number[] = [];
	while (n > 0n) {
		bytes.unshift(Number(n & 255n));
		n >>= 8n;
	}
	return Uint8Array.from([...Array(zeros).fill(0), ...bytes]);
}

export function base58CheckEncode(payload: Uint8Array): string {
	const sum = sha256(sha256(payload)).slice(0, 4);
	return base58Encode(Uint8Array.from([...payload, ...sum]));
}

export function base58CheckDecode(input: string): { payload: Uint8Array; valid: boolean } {
	const all = base58Decode(input);
	if (all.length < 5) throw new Error('Too short to carry a 4-byte checksum.');
	const payload = all.slice(0, -4);
	const sum = sha256(sha256(payload)).slice(0, 4);
	return { payload, valid: sum.every((b, i) => b === all[all.length - 4 + i]) };
}

const SPECIAL: Record<number, string> = {
	0x00: 'NULL',
	0x09: 'CHARACTER TABULATION',
	0x0a: 'LINE FEED',
	0x0d: 'CARRIAGE RETURN',
	0x20: 'SPACE',
	0x7f: 'DELETE',
	0xa0: 'NO-BREAK SPACE',
	0xad: 'SOFT HYPHEN',
	0x34f: 'COMBINING GRAPHEME JOINER',
	0x61c: 'ARABIC LETTER MARK',
	0x115f: 'HANGUL CHOSEONG FILLER',
	0x1160: 'HANGUL JUNGSEONG FILLER',
	0x180e: 'MONGOLIAN VOWEL SEPARATOR',
	0x2000: 'EN QUAD',
	0x2001: 'EM QUAD',
	0x2002: 'EN SPACE',
	0x2003: 'EM SPACE',
	0x2004: 'THREE-PER-EM SPACE',
	0x2005: 'FOUR-PER-EM SPACE',
	0x2006: 'SIX-PER-EM SPACE',
	0x2007: 'FIGURE SPACE',
	0x2008: 'PUNCTUATION SPACE',
	0x2009: 'THIN SPACE',
	0x200a: 'HAIR SPACE',
	0x200b: 'ZERO WIDTH SPACE',
	0x200c: 'ZERO WIDTH NON-JOINER',
	0x200d: 'ZERO WIDTH JOINER',
	0x200e: 'LEFT-TO-RIGHT MARK',
	0x200f: 'RIGHT-TO-LEFT MARK',
	0x2028: 'LINE SEPARATOR',
	0x2029: 'PARAGRAPH SEPARATOR',
	0x202a: 'LEFT-TO-RIGHT EMBEDDING',
	0x202b: 'RIGHT-TO-LEFT EMBEDDING',
	0x202c: 'POP DIRECTIONAL FORMATTING',
	0x202d: 'LEFT-TO-RIGHT OVERRIDE',
	0x202e: 'RIGHT-TO-LEFT OVERRIDE',
	0x202f: 'NARROW NO-BREAK SPACE',
	0x205f: 'MEDIUM MATHEMATICAL SPACE',
	0x2060: 'WORD JOINER',
	0x2061: 'FUNCTION APPLICATION',
	0x2062: 'INVISIBLE TIMES',
	0x2063: 'INVISIBLE SEPARATOR',
	0x2064: 'INVISIBLE PLUS',
	0x2066: 'LEFT-TO-RIGHT ISOLATE',
	0x2067: 'RIGHT-TO-LEFT ISOLATE',
	0x2068: 'FIRST STRONG ISOLATE',
	0x2069: 'POP DIRECTIONAL ISOLATE',
	0x3000: 'IDEOGRAPHIC SPACE',
	0x3164: 'HANGUL FILLER',
	0xfe0e: 'VARIATION SELECTOR-15 (text style)',
	0xfe0f: 'VARIATION SELECTOR-16 (emoji style)',
	0xfeff: 'ZERO WIDTH NO-BREAK SPACE (BOM)',
	0xfffc: 'OBJECT REPLACEMENT CHARACTER',
	0xfffd: 'REPLACEMENT CHARACTER'
};

const CATEGORIES: [RegExp, string][] = [
	[/\p{Lu}/u, 'Uppercase letter'],
	[/\p{Ll}/u, 'Lowercase letter'],
	[/\p{Lt}/u, 'Titlecase letter'],
	[/\p{Lm}/u, 'Modifier letter'],
	[/\p{Lo}/u, 'Letter'],
	[/\p{Mn}/u, 'Combining mark'],
	[/\p{Mc}/u, 'Spacing mark'],
	[/\p{Me}/u, 'Enclosing mark'],
	[/\p{Nd}/u, 'Digit'],
	[/\p{Nl}/u, 'Letter number'],
	[/\p{No}/u, 'Number'],
	[/\p{Pc}/u, 'Connector punctuation'],
	[/\p{Pd}/u, 'Dash'],
	[/\p{Ps}/u, 'Opening punctuation'],
	[/\p{Pe}/u, 'Closing punctuation'],
	[/\p{Pi}/u, 'Opening quote'],
	[/\p{Pf}/u, 'Closing quote'],
	[/\p{Po}/u, 'Punctuation'],
	[/\p{Sm}/u, 'Math symbol'],
	[/\p{Sc}/u, 'Currency symbol'],
	[/\p{Sk}/u, 'Modifier symbol'],
	[/\p{So}/u, 'Symbol'],
	[/\p{Zs}/u, 'Space'],
	[/\p{Zl}/u, 'Line separator'],
	[/\p{Zp}/u, 'Paragraph separator'],
	[/\p{Cc}/u, 'Control character'],
	[/\p{Cf}/u, 'Format character'],
	[/\p{Co}/u, 'Private use'],
	[/\p{Cs}/u, 'Lone surrogate']
];

const SCRIPTS = ['Latin', 'Greek', 'Cyrillic', 'Armenian', 'Hebrew', 'Arabic', 'Devanagari', 'Bengali', 'Thai', 'Georgian', 'Hangul', 'Hiragana', 'Katakana', 'Han', 'Ethiopic', 'Tamil', 'Telugu', 'Khmer', 'Lao', 'Myanmar', 'Sinhala', 'Tibetan', 'Mongolian', 'Javanese', 'Balinese', 'Sundanese', 'Gujarati', 'Gurmukhi', 'Kannada', 'Malayalam', 'Cherokee', 'Runic', 'Ogham', 'Braille', 'Common', 'Inherited'];
const scriptRes = SCRIPTS.map((s) => [new RegExp(`\\p{Script=${s}}`, 'u'), s] as const);

export interface CodePointInfo {
	char: string;
	cp: number;
	hex: string;
	category: string;
	script: string;
	name: string | null;
	utf8: string;
	utf16: string;
	invisible: boolean;
	suspicious: boolean;
}

export function codePointInfo(char: string): CodePointInfo {
	const cp = char.codePointAt(0)!;
	const category = CATEGORIES.find(([re]) => re.test(char))?.[1] ?? 'Unassigned';
	const script = scriptRes.find(([re]) => re.test(char))?.[1] ?? 'Other';
	const utf8 = [...new TextEncoder().encode(char)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
	const utf16 = Array.from({ length: char.length }, (_, i) => char.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join(' ');
	const invisible = /[\p{Cf}\p{Cc}\p{Zl}\p{Zp}]/u.test(char) || (/\p{Zs}/u.test(char) && cp !== 0x20) || [0x115f, 0x1160, 0x3164, 0x34f, 0x180e].includes(cp);
	const suspicious = invisible && ![0x09, 0x0a, 0x0d].includes(cp);
	return {
		char,
		cp,
		hex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
		category,
		script,
		name: SPECIAL[cp] ?? null,
		utf8,
		utf16,
		invisible,
		suspicious
	};
}

export interface TextInspection {
	codePoints: number;
	graphemes: number;
	utf16Units: number;
	utf8Bytes: number;
	scripts: Record<string, number>;
	suspicious: CodePointInfo[];
	nfc: boolean;
	nfkc: boolean;
}

export function inspectText(text: string): TextInspection {
	const cps = [...text];
	const scripts: Record<string, number> = {};
	const suspicious: CodePointInfo[] = [];
	const seen = new Set<number>();
	for (const ch of cps) {
		const info = codePointInfo(ch);
		if (!['Common', 'Inherited'].includes(info.script)) scripts[info.script] = (scripts[info.script] ?? 0) + 1;
		if (info.suspicious && !seen.has(info.cp)) {
			seen.add(info.cp);
			suspicious.push(info);
		}
	}
	const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
	return {
		codePoints: cps.length,
		graphemes: seg ? [...seg.segment(text)].length : cps.length,
		utf16Units: text.length,
		utf8Bytes: new TextEncoder().encode(text).length,
		scripts,
		suspicious,
		nfc: text === text.normalize('NFC'),
		nfkc: text === text.normalize('NFKC')
	};
}

const CRC_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c >>> 0;
	}
	return t;
})();

export function crc32Update(crc: number, data: Uint8Array): number {
	let c = ~crc >>> 0;
	for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
	return ~c >>> 0;
}

export const checksumAlgorithms = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512', 'SHA3-256', 'BLAKE3', 'CRC32'] as const;
export type ChecksumAlgorithm = (typeof checksumAlgorithms)[number];

export interface Hasher {
	update(data: Uint8Array): void;
	digest(): string;
}

export function createHasher(alg: ChecksumAlgorithm): Hasher {
	if (alg === 'CRC32') {
		let crc = 0;
		return {
			update: (d) => (crc = crc32Update(crc, d)),
			digest: () => crc.toString(16).padStart(8, '0')
		};
	}
	const make = { MD5: nobleMd5, 'SHA-1': sha1, 'SHA-256': sha256, 'SHA-384': sha384, 'SHA-512': sha512, 'SHA3-256': sha3_256, BLAKE3: blake3 }[alg];
	const h = make.create();
	return {
		update: (d) => void h.update(d),
		digest: () => [...h.digest()].map((b) => b.toString(16).padStart(2, '0')).join('')
	};
}

export function guessHashAlgorithm(hex: string): ChecksumAlgorithm[] {
	const h = hex.trim().toLowerCase();
	if (!/^[0-9a-f]+$/.test(h)) return [];
	const byLen: Record<number, ChecksumAlgorithm[]> = { 8: ['CRC32'], 32: ['MD5'], 40: ['SHA-1'], 64: ['SHA-256', 'SHA3-256', 'BLAKE3'], 96: ['SHA-384'], 128: ['SHA-512'] };
	return byLen[h.length] ?? [];
}
