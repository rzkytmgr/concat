const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

export function utf8Encode(text: string): Uint8Array<ArrayBuffer> {
	return encoder.encode(text);
}

export function utf8Decode(bytes: Uint8Array): string {
	try {
		return decoder.decode(bytes);
	} catch {
		throw new Error('Decoded bytes are not valid UTF-8 text.');
	}
}

export interface HexOptions {
	uppercase?: boolean;
	separator?: string;
	prefix?: boolean;
}

export function bytesToHex(bytes: Uint8Array, { uppercase = false, separator = '', prefix = false }: HexOptions = {}): string {
	const parts: string[] = [];
	for (const b of bytes) {
		const h = b.toString(16).padStart(2, '0');
		parts.push((prefix ? '0x' : '') + (uppercase ? h.toUpperCase() : h));
	}
	return parts.join(separator);
}

export function hexToBytes(input: string): Uint8Array<ArrayBuffer> {
	const s = input.replace(/0x|\\x/gi, '').replace(/[\s:,-]+/g, '');
	if (!/^[0-9a-fA-F]*$/.test(s)) {
		throw new Error('Input contains characters that are not hexadecimal digits.');
	}
	if (s.length % 2 !== 0) {
		throw new Error(`Hex needs an even number of digits; got ${s.length}.`);
	}
	const out = new Uint8Array(s.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
	return out;
}

export type UrlEncodeMode = 'component' | 'uri' | 'form';

export function urlEncode(text: string, mode: UrlEncodeMode = 'component'): string {
	try {
		if (mode === 'uri') return encodeURI(text);
		const encoded = encodeURIComponent(text);
		return mode === 'form' ? encoded.replace(/%20/g, '+') : encoded;
	} catch {
		throw new Error('Text contains an unpaired surrogate character that cannot be encoded.');
	}
}

export function urlDecode(text: string, { plusAsSpace = false } = {}): string {
	const s = plusAsSpace ? text.replace(/\+/g, ' ') : text;
	try {
		return decodeURIComponent(s);
	} catch {
		const bad = s.match(/%(?![0-9a-fA-F]{2})/);
		throw new Error(
			bad
				? `Found a '%' at position ${bad.index! + 1} that isn't followed by two hex digits.`
				: 'A percent-escape decodes to bytes that are not valid UTF-8.'
		);
	}
}

const escapeMap: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

export function htmlEscape(text: string, { nonAscii = false } = {}): string {
	let out = text.replace(/[&<>"']/g, (c) => escapeMap[c]);
	if (nonAscii) {
		out = out.replace(/[^\x00-\x7f]/gu, (c) => `&#x${c.codePointAt(0)!.toString(16).toUpperCase()};`);
	}
	return out;
}

const named: Record<string, string> = {
	amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
	copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
	lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
	bull: '•', middot: '·', para: '¶', sect: '§', deg: '°', plusmn: '±',
	times: '×', divide: '÷', micro: 'µ', euro: '€', pound: '£', yen: '¥', cent: '¢',
	frac12: '½', frac14: '¼', frac34: '¾', sup2: '²', sup3: '³',
	larr: '←', rarr: '→', uarr: '↑', darr: '↓', harr: '↔',
	le: '≤', ge: '≥', ne: '≠', infin: '∞', check: '✓', shy: '­',
	iexcl: '¡', iquest: '¿', acute: '´', cedil: '¸', uml: '¨', ordf: 'ª', ordm: 'º'
};

export function htmlUnescape(text: string): string {
	return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (whole, body: string) => {
		if (body[0] === '#') {
			const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
			if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return whole;
			return String.fromCodePoint(code);
		}
		return named[body] ?? named[body.toLowerCase()] ?? whole;
	});
}

export function bytesToBase64(bytes: Uint8Array, { urlSafe = false } = {}): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	const b64 = btoa(binary);
	return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
	let s = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
	if (!/^[A-Za-z0-9+/]*$/.test(s)) {
		throw new Error('Input contains characters that are not valid Base64.');
	}
	if (s.length % 4 === 1) {
		throw new Error('Input length is not valid Base64.');
	}
	s += '='.repeat((4 - (s.length % 4)) % 4);
	const binary = atob(s);
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
