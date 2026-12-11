import { utf8Decode, utf8Encode } from './encoding';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const prefixes: Record<number, RegExp> = { 2: /^0b/i, 8: /^0o/i, 16: /^0x/i };

export function parseInteger(input: string, base: number): bigint {
	if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('Base must be between 2 and 36.');
	let s = input.trim().replace(/[\s_,']/g, '').toLowerCase();
	let negative = false;
	if (s.startsWith('-')) {
		negative = true;
		s = s.slice(1);
	} else if (s.startsWith('+')) s = s.slice(1);
	if (prefixes[base]) s = s.replace(prefixes[base], '');
	if (!s) throw new Error('Enter a number.');
	const valid = DIGITS.slice(0, base);
	let n = 0n;
	const b = BigInt(base);
	for (const [i, c] of [...s].entries()) {
		const d = valid.indexOf(c);
		if (d < 0) throw new Error(`“${c}” at position ${i + 1} is not a base-${base} digit (allowed: ${base <= 10 ? `0–${base - 1}` : `0–9, a–${valid.at(-1)}`}).`);
		n = n * b + BigInt(d);
	}
	return negative ? -n : n;
}

export function formatInteger(n: bigint, base: number): string {
	return n.toString(base);
}

export function groupDigits(digits: string, size: number, sep = ' '): string {
	const neg = digits.startsWith('-');
	const d = neg ? digits.slice(1) : digits;
	const out: string[] = [];
	for (let end = d.length; end > 0; end -= size) out.unshift(d.slice(Math.max(0, end - size), end));
	return (neg ? '-' : '') + out.join(sep);
}

export function bitLength(n: bigint): number {
	const m = n < 0n ? -n : n;
	return m === 0n ? 1 : m.toString(2).length;
}

export type CodeFormat = 'dec' | 'hex' | 'bin' | 'oct';
const radix: Record<CodeFormat, number> = { dec: 10, hex: 16, bin: 2, oct: 8 };

export type CodeUnit = 'codepoint' | 'utf8';

export function textToCodes(text: string, format: CodeFormat, unit: CodeUnit = 'codepoint', separator = ' '): string {
	const values = unit === 'utf8' ? [...utf8Encode(text)] : [...text].map((c) => c.codePointAt(0)!);
	return values
		.map((v) => {
			const s = v.toString(radix[format]);
			if (format === 'bin') return s.padStart(v > 0xff ? Math.ceil(s.length / 8) * 8 : 8, '0');
			if (format === 'hex') return s.toUpperCase().padStart(v > 0xff ? 4 : 2, '0');
			if (format === 'oct') return s.padStart(3, '0');
			return s;
		})
		.join(separator);
}

export function codesToText(input: string, format: CodeFormat, unit: CodeUnit = 'codepoint'): string {
	const tokens = input
		.trim()
		.split(/[\s,;]+/)
		.filter(Boolean)
		.map((t) => t.replace(/^(0x|0b|0o|u\+|\\u|\\x|&#x?)/i, '').replace(/;$/, ''));
	const values = tokens.map((t, i) => {
		const n = Number(parseInteger(t, radix[format]));
		if (n < 0 || n > (unit === 'utf8' ? 0xff : 0x10ffff)) {
			throw new Error(`Value #${i + 1} (${t}) is out of range for ${unit === 'utf8' ? 'a byte' : 'a code point'}.`);
		}
		return n;
	});
	if (unit === 'utf8') return utf8Decode(new Uint8Array(values));
	return values
		.map((v, i) => {
			if (v >= 0xd800 && v <= 0xdfff) throw new Error(`Value #${i + 1} is a surrogate, not a character.`);
			return String.fromCodePoint(v);
		})
		.join('');
}

export function textToBinary(text: string, separator = ' '): string {
	return [...utf8Encode(text)].map((b) => b.toString(2).padStart(8, '0')).join(separator);
}

export function binaryToText(input: string): string {
	const s = input.replace(/[\s,_]+/g, '');
	if (!/^[01]*$/.test(s)) throw new Error('Binary can only contain 0 and 1 (spaces are fine).');
	if (s.length % 8 !== 0) throw new Error(`Got ${s.length} bits, which isn't a whole number of bytes (multiples of 8).`);
	const bytes = new Uint8Array(s.length / 8);
	for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.slice(i * 8, i * 8 + 8), 2);
	return utf8Decode(bytes);
}

export const numericTypes = ['int8', 'uint8', 'int16', 'uint16', 'int32', 'uint32', 'int64', 'uint64', 'float32', 'float64'] as const;
export type NumericType = (typeof numericTypes)[number];
export type Endian = 'big' | 'little';

export function typeSize(t: NumericType): number {
	return Number(t.replace(/\D/g, '')) / 8;
}

export function numberToBytes(value: string, type: NumericType, endian: Endian): Uint8Array<ArrayBuffer> {
	const size = typeSize(type);
	const buf = new ArrayBuffer(size);
	const view = new DataView(buf);
	const le = endian === 'little';
	const v = value.trim();
	if (!v) throw new Error('Enter a number.');

	if (type.startsWith('float')) {
		const f = Number(v);
		if (Number.isNaN(f) && !/^nan$/i.test(v)) throw new Error(`“${v}” is not a number.`);
		if (type === 'float32') view.setFloat32(0, f, le);
		else view.setFloat64(0, f, le);
		return new Uint8Array(buf);
	}

	const n = /^[-+]?0x/i.test(v) ? parseInteger(v, 16) : parseInteger(v, 10);
	const bits = BigInt(size * 8);
	const signed = !type.startsWith('u');
	const min = signed ? -(1n << (bits - 1n)) : 0n;
	const max = signed ? (1n << (bits - 1n)) - 1n : (1n << bits) - 1n;
	if (n < min || n > max) throw new Error(`${type} holds ${min} to ${max}; ${n} doesn't fit.`);
	let u = n < 0n ? (1n << bits) + n : n;
	const bytes = new Uint8Array(size);
	for (let i = size - 1; i >= 0; i--) {
		bytes[i] = Number(u & 0xffn);
		u >>= 8n;
	}
	return le ? bytes.reverse() : bytes;
}

export function bytesToNumber(bytes: Uint8Array, type: NumericType, endian: Endian): string {
	const size = typeSize(type);
	if (bytes.length !== size) throw new Error(`${type} needs ${size} bytes; got ${bytes.length}.`);
	const view = new DataView(bytes.buffer, bytes.byteOffset, size);
	const le = endian === 'little';
	switch (type) {
		case 'float32':
			return String(view.getFloat32(0, le));
		case 'float64':
			return String(view.getFloat64(0, le));
	}
	const ordered = le ? [...bytes].reverse() : [...bytes];
	let u = 0n;
	for (const b of ordered) u = (u << 8n) | BigInt(b);
	const bits = BigInt(size * 8);
	if (!type.startsWith('u') && u >= 1n << (bits - 1n)) u -= 1n << bits;
	return u.toString();
}

