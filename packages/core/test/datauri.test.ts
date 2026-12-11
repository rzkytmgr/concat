import { describe, expect, it } from 'vitest';
import { decodeDataInput, detectImage, svgToDataUri, toDataUri, unwrapDataInput } from '../src';

const PNG_1PX =
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const bytesOf = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const utf8 = (s: string) => new TextEncoder().encode(s);

describe('detectImage', () => {
	it('recognizes binary formats by their magic bytes', () => {
		expect(detectImage(bytesOf(PNG_1PX))).toBe('png');
		expect(detectImage(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
		expect(detectImage(utf8('GIF89a'))).toBe('gif');
	});

	it('recognizes SVG after an XML declaration, comments and a doctype', () => {
		expect(detectImage(utf8('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('svg');
		expect(detectImage(utf8('\uFEFF<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg>\n<svg>'))).toBe('svg');
	});

	it('returns null for other data', () => {
		expect(detectImage(utf8('hello world'))).toBeNull();
		expect(detectImage(utf8('<svgfoo>'))).toBeNull();
		expect(detectImage(utf8('<html><svg></svg></html>'))).toBeNull();
	});
});

describe('toDataUri', () => {
	it('builds a base64 data URI', () => {
		expect(toDataUri(bytesOf(PNG_1PX), 'image/png')).toBe(`data:image/png;base64,${PNG_1PX}`);
	});
});

describe('svgToDataUri', () => {
	it('collapses whitespace, swaps double quotes and escapes only what must be escaped', () => {
		const uri = svgToDataUri('<svg xmlns="http://www.w3.org/2000/svg">\n  <path fill="#f00" d="M0 0h1"/>\n</svg>');
		expect(uri).toBe("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E %3Cpath fill='%23f00' d='M0 0h1'/%3E %3C/svg%3E");
	});

	it('keeps double quotes (escaped) when the SVG already uses single quotes', () => {
		expect(svgToDataUri(`<svg><text font-family="it's">x</text></svg>`)).toContain('%22it\'s%22');
	});

	it('escapes non-ASCII text, including characters outside the BMP', () => {
		const uri = svgToDataUri('<svg><text>é 😀</text></svg>');
		expect(uri).toContain('%C3%A9');
		expect(uri).toContain('%F0%9F%98%80');
		expect(decodeURIComponent(uri.slice('data:image/svg+xml,'.length))).toBe('<svg><text>é 😀</text></svg>');
	});
});

describe('unwrapDataInput', () => {
	it('strips CSS url(), src= and quotes', () => {
		expect(unwrapDataInput(`url("data:image/png;base64,AAAA");`)).toBe('data:image/png;base64,AAAA');
		expect(unwrapDataInput(`src='data:image/png;base64,AAAA'`)).toBe('data:image/png;base64,AAAA');
		expect(unwrapDataInput('  "AAAA"  ')).toBe('AAAA');
	});
});

describe('decodeDataInput', () => {
	it('decodes a base64 data URI and keeps the declared type', () => {
		const r = decodeDataInput(`data:image/png;base64,${PNG_1PX}`);
		expect(r.declared).toBe('image/png');
		expect(r.kind).toBe('png');
		expect(r.bytes).toEqual(bytesOf(PNG_1PX));
	});

	it('decodes raw base64, with line breaks and URL-safe characters', () => {
		const wrapped = PNG_1PX.replace(/(.{20})/g, '$1\n').replace(/\+/g, '-').replace(/\//g, '_');
		const r = decodeDataInput(wrapped);
		expect(r.declared).toBeNull();
		expect(r.kind).toBe('png');
	});

	it('reports what the data really is when the header is wrong', () => {
		const r = decodeDataInput(`data:image/jpeg;base64,${PNG_1PX}`);
		expect(r.declared).toBe('image/jpeg');
		expect(r.kind).toBe('png');
	});

	it('decodes a percent-encoded SVG data URI', () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#f00"/></svg>';
		const r = decodeDataInput(svgToDataUri(svg));
		expect(r.kind).toBe('svg');
		expect(new TextDecoder().decode(r.bytes)).toBe(svg.replace(/"/g, "'"));
	});

	it('accepts extra parameters before base64', () => {
		expect(decodeDataInput(`data:image/png;name=a.png;base64,${PNG_1PX}`).kind).toBe('png');
	});

	it('marks data that is not an image', () => {
		expect(decodeDataInput(btoa('hello')).kind).toBeNull();
	});

	it('rejects empty and malformed input', () => {
		expect(() => decodeDataInput('   ')).toThrow(/Paste/);
		expect(() => decodeDataInput('data:image/png;base64')).toThrow(/comma/);
		expect(() => decodeDataInput('not base64!')).toThrow(/not valid Base64/);
		expect(() => decodeDataInput('data:image/svg+xml,%E0%A4%A')).toThrow(/percent/);
		expect(() => decodeDataInput('data:image/png;base64,')).toThrow(/no data/);
	});
});
