import { describe, expect, it } from 'vitest';
import {
	base32Decode,
	base32Encode,
	base58CheckDecode,
	base58CheckEncode,
	base58Decode,
	base58Encode,
	codePointInfo,
	convertUnit,
	countWeekdays,
	createHasher,
	dateDiff,
	formatNumber,
	guessHashAlgorithm,
	inspectText,
	parseLocalDateTime,
	shiftDate,
	unitCategories
} from '../src';

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);
const d = (s: string) => parseLocalDateTime(s)!;
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);

describe('dates', () => {
	it('parses and rejects impossible dates', () => {
		expect(iso(d('2024-02-29T13:05'))).toBe('2024-02-29T13:05');
		expect(parseLocalDateTime('2023-02-29')).toBeNull();
		expect(parseLocalDateTime('nope')).toBeNull();
	});
	it('splits a difference into calendar parts', () => {
		const r = dateDiff(d('2024-01-31'), d('2025-03-01T06:30'));
		expect([r.years, r.months, r.days, r.hours, r.minutes]).toEqual([1, 1, 1, 6, 30]);
		expect(dateDiff(d('2024-03-10'), d('2024-03-01')).sign).toBe(-1);
		expect(dateDiff(d('2024-01-01'), d('2024-12-31')).totalDays).toBe(365);
		expect(dateDiff(d('2024-01-01'), d('2024-12-31'), true).totalDays).toBe(366);
	});
	it('counts weekdays', () => {
		expect(countWeekdays(d('2026-12-07'), d('2026-12-14'))).toEqual({ weekdays: 5, weekend: 2 });
		expect(countWeekdays(d('2026-12-12'), d('2026-12-14'))).toEqual({ weekdays: 0, weekend: 2 });
		expect(countWeekdays(d('2026-12-11'), d('2026-12-15')).weekdays).toBe(2);
		expect(dateDiff(d('2026-01-01'), d('2026-12-31'), true).weekdays).toBe(261);
	});
	it('adds months with end-of-month clamping and business days', () => {
		expect(iso(shiftDate(d('2024-01-31'), { months: 1 }))).toBe('2024-02-29T00:00');
		expect(iso(shiftDate(d('2026-12-11'), { days: 3 }, true))).toBe('2026-12-16T00:00');
		expect(iso(shiftDate(d('2026-12-14'), { days: -1 }, true))).toBe('2026-12-11T00:00');
		expect(iso(shiftDate(d('2024-01-01'), { weeks: 2, hours: 30 }))).toBe('2024-01-16T06:00');
	});
});

describe('units', () => {
	const unit = (cat: string, id: string) => unitCategories.find((c) => c.id === cat)!.units.find((u) => u.id === id)!;
	it('converts linear units', () => {
		expect(convertUnit(1, unit('length', 'mi'), unit('length', 'km'))).toBeCloseTo(1.609344, 9);
		expect(convertUnit(1, unit('data', 'GiB'), unit('data', 'MB'))).toBeCloseTo(1073.741824, 9);
		expect(convertUnit(100, unit('speed', 'kmh'), unit('speed', 'mps'))).toBeCloseTo(27.7778, 4);
		expect(convertUnit(1, unit('mass', 'lb'), unit('mass', 'oz'))).toBeCloseTo(16, 9);
	});
	it('converts temperature with offsets', () => {
		expect(convertUnit(100, unit('temperature', 'c'), unit('temperature', 'f'))).toBeCloseTo(212, 9);
		expect(convertUnit(-40, unit('temperature', 'f'), unit('temperature', 'c'))).toBeCloseTo(-40, 9);
		expect(convertUnit(0, unit('temperature', 'k'), unit('temperature', 'c'))).toBeCloseTo(-273.15, 9);
	});
	it('formats numbers readably', () => {
		expect(formatNumber(1609.344)).toBe('1,609.344');
		expect(formatNumber(0.1 + 0.2)).toBe('0.3');
		expect(formatNumber(1e-9)).toBe('1e-9');
		expect(formatNumber(1.5e20)).toBe('1.5e+20');
	});
});

describe('base32 and base58', () => {
	it('matches the RFC 4648 test vectors', () => {
		const v: [string, string][] = [['', ''], ['f', 'MY======'], ['fo', 'MZXQ===='], ['foo', 'MZXW6==='], ['foob', 'MZXW6YQ='], ['fooba', 'MZXW6YTB'], ['foobar', 'MZXW6YTBOI======']];
		for (const [plain, b32] of v) {
			expect(base32Encode(enc(plain))).toBe(b32);
			expect(dec(base32Decode(b32))).toBe(plain);
		}
		expect(base32Encode(enc('foobar'), 'hex')).toBe('CPNMUOJ1E8======');
		expect(dec(base32Decode('mzxw6ytboi'))).toBe('foobar');
		expect(() => base32Decode('MZ1W')).toThrow(/not a Base32/);
	});
	it('handles Crockford aliases', () => {
		const e = base32Encode(enc('hi'), 'crockford');
		expect(dec(base32Decode(e.toLowerCase().replace(/0/g, 'o'), 'crockford'))).toBe('hi');
	});
	it('encodes Base58 with leading zeros', () => {
		expect(base58Encode(enc('Hello World!'))).toBe('2NEpo7TZRRrLZSi2U');
		expect(base58Encode(Uint8Array.from([0, 0, 1]))).toBe('112');
		expect([...base58Decode('112')]).toEqual([0, 0, 1]);
		expect(() => base58Decode('0abc')).toThrow(/left out/);
	});
	it('checks Base58Check checksums', () => {
		const hex = '00f54a5851e9372b87810a8e60cdd2e7cfd80b6e31';
		const payload = Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)));
		const addr = base58CheckEncode(payload);
		expect(addr).toBe('1PMycacnJaSqwwJqjawXBErnLsZ7RkXUAs');
		expect(base58CheckDecode(addr).valid).toBe(true);
		expect(base58CheckDecode(addr.slice(0, -1) + 't').valid).toBe(false);
	});
});

describe('unicode', () => {
	it('describes code points', () => {
		const e = codePointInfo('é');
		expect([e.hex, e.category, e.script, e.utf8]).toEqual(['U+00E9', 'Lowercase letter', 'Latin', 'C3 A9']);
		const z = codePointInfo('​');
		expect([z.name, z.invisible, z.suspicious]).toEqual(['ZERO WIDTH SPACE', true, true]);
		expect(codePointInfo('😀').utf16).toBe('D83D DE00');
		expect(codePointInfo('\n').suspicious).toBe(false);
	});
	it('summarizes text and finds hidden characters', () => {
		const t = inspectText('pa​ypal е́');
		expect(t.suspicious.map((s) => s.hex)).toEqual(['U+200B']);
		expect(t.scripts).toEqual({ Latin: 6, Cyrillic: 1 });
		expect(t.nfc).toBe(true);
		expect(inspectText('e\u0301').nfc).toBe(false);
		expect(t.codePoints).toBe(10);
		expect(t.graphemes).toBe(9);
		expect(inspectText('👨‍👩‍👧').graphemes).toBe(1);
	});
});

describe('checksums', () => {
	it('hashes in chunks the same as at once', () => {
		const data = enc('The quick brown fox jumps over the lazy dog');
		const known: Record<string, string> = {
			MD5: '9e107d9d372bb6826bd81d3542a419d6',
			'SHA-1': '2fd4e1c67a2d28fced849ee1bb76e7391b93eb12',
			'SHA-256': 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
			CRC32: '414fa339'
		};
		for (const [alg, hex] of Object.entries(known)) {
			const h = createHasher(alg as never);
			h.update(data.slice(0, 10));
			h.update(data.slice(10));
			expect(h.digest()).toBe(hex);
		}
		expect(createHasher('BLAKE3').digest()).toBe('af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262');
	});
	it('guesses an algorithm from a hash length', () => {
		expect(guessHashAlgorithm('9E107D9D372BB6826BD81D3542A419D6')).toEqual(['MD5']);
		expect(guessHashAlgorithm('xyz')).toEqual([]);
	});
});
