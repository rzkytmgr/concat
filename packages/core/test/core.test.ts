import { describe, expect, it } from 'vitest';
import {
	aesGcmDecrypt,
	aesGcmEncrypt,
	aesGcmIterations,
	base64ToBytes,
	bytesToBase64,
	bytesToHex,
	charsets,
	generatePassword,
	generateToken,
	hexToBytes,
	hmac,
	htmlEscape,
	htmlUnescape,
	inspectUuid,
	md5,
	passwordEntropy,
	randomInt,
	sha,
	sha3,
	urlDecode,
	urlEncode,
	utf8Decode,
	utf8Encode,
	uuidV4,
	uuidV7,
	getTool,
	movedTools,
	suggestTools
} from '../src/index';

const hex = (b: Uint8Array) => bytesToHex(b);

describe('base64', () => {
	const vectors: [string, string][] = [
		['', ''],
		['f', 'Zg=='],
		['fo', 'Zm8='],
		['foo', 'Zm9v'],
		['foob', 'Zm9vYg=='],
		['fooba', 'Zm9vYmE='],
		['foobar', 'Zm9vYmFy']
	];

	it.each(vectors)('encodes %j', (plain, b64) => {
		expect(bytesToBase64(utf8Encode(plain))).toBe(b64);
	});

	it.each(vectors)('decodes %j', (plain, b64) => {
		expect(utf8Decode(base64ToBytes(b64))).toBe(plain);
	});

	it('round-trips non-ASCII text', () => {
		const text = 'halo dunia — ✓ 你好';
		expect(utf8Decode(base64ToBytes(bytesToBase64(utf8Encode(text))))).toBe(text);
	});

	it('uses the URL-safe alphabet without padding', () => {
		const bytes = new Uint8Array([0xfb, 0xff, 0xbf]);
		expect(bytesToBase64(bytes)).toBe('+/+/');
		expect(bytesToBase64(bytes, { urlSafe: true })).toBe('-_-_');
		expect(bytesToBase64(utf8Encode('f'), { urlSafe: true })).toBe('Zg');
		expect(utf8Decode(base64ToBytes('Zg'))).toBe('f');
	});

	it('rejects invalid input', () => {
		expect(() => base64ToBytes('abc$')).toThrow();
		expect(() => base64ToBytes('abcde')).toThrow();
	});
});

describe('sha', () => {
	it('SHA-1', async () => {
		expect(bytesToHex(await sha('SHA-1', utf8Encode('abc')))).toBe(
			'a9993e364706816aba3e25717850c26c9cd0d89d'
		);
	});
	it('SHA-256', async () => {
		expect(bytesToHex(await sha('SHA-256', utf8Encode('abc')))).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});
});

describe('hex', () => {
	it('formats bytes with options', () => {
		const b = new Uint8Array([0xde, 0xad, 0x01]);
		expect(bytesToHex(b)).toBe('dead01');
		expect(bytesToHex(b, { uppercase: true, separator: ' ' })).toBe('DE AD 01');
		expect(bytesToHex(b, { prefix: true, separator: ', ' })).toBe('0xde, 0xad, 0x01');
	});

	it('parses loosely formatted dumps', () => {
		for (const s of ['dead01', 'DE AD 01', 'de:ad:01', '0xde, 0xad, 0x01', '\\xde\\xad\\x01', 'de-ad-01']) {
			expect(hex(hexToBytes(s))).toBe('dead01');
		}
	});

	it('rejects bad input', () => {
		expect(() => hexToBytes('abc')).toThrow(/even/);
		expect(() => hexToBytes('zz')).toThrow(/hexadecimal/);
	});
});

describe('url', () => {
	it('encodes in each mode', () => {
		expect(urlEncode('a b&c=d/é')).toBe('a%20b%26c%3Dd%2F%C3%A9');
		expect(urlEncode('a b&c=d/é', 'form')).toBe('a+b%26c%3Dd%2F%C3%A9');
		expect(urlEncode('https://x.y/a b?q=1&r=é', 'uri')).toBe('https://x.y/a%20b?q=1&r=%C3%A9');
	});

	it('decodes, optionally treating + as space', () => {
		expect(urlDecode('a%20b%2Bc+d')).toBe('a b+c+d');
		expect(urlDecode('a%20b%2Bc+d', { plusAsSpace: true })).toBe('a b+c d');
	});

	it('explains malformed escapes', () => {
		expect(() => urlDecode('100%')).toThrow(/position 4/);
		expect(() => urlDecode('%C3')).toThrow(/UTF-8/);
	});
});

describe('html entities', () => {
	it('escapes the significant characters', () => {
		expect(htmlEscape(`<a href="x">Tom & Jerry's</a>`)).toBe(
			'&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;'
		);
	});

	it('optionally escapes non-ASCII as code points', () => {
		expect(htmlEscape('é 😀', { nonAscii: true })).toBe('&#xE9; &#x1F600;');
	});

	it('unescapes numeric and common named entities', () => {
		expect(htmlUnescape('&lt;&#60;&#x3C;&copy;&nbsp;&mdash;')).toBe('<<<© —');
	});

	it('leaves unknown or invalid entities alone', () => {
		expect(htmlUnescape('&bogus; &#xD800; &#x110000; & alone')).toBe('&bogus; &#xD800; &#x110000; & alone');
	});
});

describe('md5', () => {
	it.each([
		['', 'd41d8cd98f00b204e9800998ecf8427e'],
		['abc', '900150983cd24fb0d6963f7d28e17f72'],
		['message digest', 'f96b697d7cb7938d525a2f31aaf161d0']
	])('%j', (input, digest) => {
		expect(hex(md5(utf8Encode(input)))).toBe(digest);
	});
});

describe('sha3', () => {
	it.each([
		['SHA3-224', 'e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf'],
		['SHA3-256', '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532'],
		[
			'SHA3-384',
			'ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25'
		],
		[
			'SHA3-512',
			'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0'
		]
	] as const)('%s("abc")', (alg, digest) => {
		expect(hex(sha3(alg, utf8Encode('abc')))).toBe(digest);
	});

	it('Keccak-256 of empty input', () => {
		expect(hex(sha3('Keccak-256', new Uint8Array()))).toBe(
			'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
		);
	});
});

describe('hmac', () => {
	const key = utf8Encode('Jefe');
	const msg = utf8Encode('what do ya want for nothing?');

	it('SHA-1 (RFC 2202 case 2)', async () => {
		expect(hex(await hmac('SHA-1', key, msg))).toBe('effcdf6ae5eb2fa2d27416d5f184df9c259a7c79');
	});
	it('SHA-256 (RFC 4231 case 2)', async () => {
		expect(hex(await hmac('SHA-256', key, msg))).toBe(
			'5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'
		);
	});
	it('SHA-512 (RFC 4231 case 2)', async () => {
		expect(hex(await hmac('SHA-512', key, msg))).toBe(
			'164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737'
		);
	});
	it('rejects an empty key', async () => {
		await expect(hmac('SHA-256', new Uint8Array(), msg)).rejects.toThrow(/key/);
	});
});

describe('aes-gcm', () => {
	const opts = { iterations: 1000 };

	it('round-trips and records the iteration count', async () => {
		const text = 'rahasia ✓';
		const box = await aesGcmEncrypt(utf8Encode(text), 'hunter2', opts);
		expect(aesGcmIterations(box)).toBe(1000);
		expect(utf8Decode(await aesGcmDecrypt(box, 'hunter2'))).toBe(text);
	});

	it('uses a fresh salt and IV each time', async () => {
		const a = await aesGcmEncrypt(utf8Encode('same'), 'pw', opts);
		const b = await aesGcmEncrypt(utf8Encode('same'), 'pw', opts);
		expect(hex(a)).not.toBe(hex(b));
	});

	it('fails on a wrong password or tampered data', async () => {
		const box = await aesGcmEncrypt(utf8Encode('secret'), 'right', opts);
		await expect(aesGcmDecrypt(box, 'wrong')).rejects.toThrow(/Wrong password/);
		const tampered = box.slice();
		tampered[tampered.length - 1] ^= 1;
		await expect(aesGcmDecrypt(tampered, 'right')).rejects.toThrow(/Wrong password/);
	});

	it('rejects input that is not in this format', async () => {
		await expect(aesGcmDecrypt(new Uint8Array(10), 'pw')).rejects.toThrow(/short/);
		await expect(aesGcmDecrypt(new Uint8Array(60).fill(9), 'pw')).rejects.toThrow(/version/);
	});
});

describe('uuid', () => {
	const shape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

	it('v4 has the right version and variant', () => {
		const id = uuidV4();
		expect(id).toMatch(shape);
		expect(id[14]).toBe('4');
	});

	it('v7 embeds the timestamp and sorts by time', () => {
		const t = Date.UTC(2026, 0, 2, 3, 4, 5, 678);
		const id = uuidV7(t);
		expect(id).toMatch(shape);
		expect(id[14]).toBe('7');
		expect(inspectUuid(id).timestamp?.getTime()).toBe(t);
		expect(uuidV7(t) < uuidV7(t + 1)).toBe(true);
	});

	it('inspects v1 and loose formats', () => {
		const info = inspectUuid('{6BA7B8109DAD11D180B400C04FD430C8}');
		expect(info.canonical).toBe('6ba7b810-9dad-11d1-80b4-00c04fd430c8');
		expect(info.version).toBe(1);
		expect(info.variant).toBe('RFC 9562');
		expect(info.timestamp?.getUTCFullYear()).toBe(1998);
	});

	it('recognises nil and max, rejects junk', () => {
		expect(inspectUuid('00000000-0000-0000-0000-000000000000').special).toBe('nil');
		expect(inspectUuid('urn:uuid:ffffffff-ffff-ffff-ffff-ffffffffffff').special).toBe('max');
		expect(() => inspectUuid('not-a-uuid')).toThrow();
	});
});

describe('passwords and tokens', () => {
	it('randomInt stays in range', () => {
		for (let i = 0; i < 1000; i++) {
			const n = randomInt(7);
			expect(n).toBeGreaterThanOrEqual(0);
			expect(n).toBeLessThan(7);
		}
	});

	it('includes every selected set', () => {
		for (let i = 0; i < 50; i++) {
			const pw = generatePassword({ length: 8, sets: ['lower', 'upper', 'digits', 'symbols'] });
			expect(pw).toHaveLength(8);
			for (const set of Object.values(charsets)) expect([...pw].some((c) => set.includes(c))).toBe(true);
		}
	});

	it('can avoid ambiguous characters', () => {
		const pw = generatePassword({ length: 500, sets: ['lower', 'upper', 'digits'], avoidAmbiguous: true });
		expect(pw).not.toMatch(/[Il1O0o]/);
	});

	it('validates options', () => {
		expect(() => generatePassword({ length: 10, sets: [] })).toThrow();
		expect(() => generatePassword({ length: 2, sets: ['lower', 'upper', 'digits'] })).toThrow(/at least 3/);
	});

	it('estimates entropy', () => {
		expect(passwordEntropy({ length: 16, sets: ['lower', 'upper', 'digits', 'symbols'] })).toBeCloseTo(
			16 * Math.log2(26 + 26 + 10 + charsets.symbols.length)
		);
	});

	it('generates tokens of the right length', () => {
		expect(generateToken(16, 'hex')).toMatch(/^[0-9a-f]{32}$/);
		expect(generateToken(32, 'base64url')).toMatch(/^[A-Za-z0-9_-]{43}$/);
	});
});

describe('moved tools and suggestions', () => {
	it('points every old slug at a tool that exists', () => {
		for (const [from, to] of Object.entries(movedTools)) {
			expect(getTool(from)).toBeUndefined();
			expect(getTool(to)).toBeDefined();
		}
	});
	it('suggests tools from words in a broken URL', () => {
		expect(suggestTools('/tools/base-64-encoder/').map((t) => t.slug)).toContain('base64');
		expect(suggestTools('/tools/json-formater/')[0]?.slug).toBe('json-format');
		expect(suggestTools('/zzz/')).toEqual([]);
	});
});

describe('suggestTools noise', () => {
	it('ignores short and filler words', () => {
		expect(suggestTools('/what/is/this/')).toEqual([]);
		expect(suggestTools('/tools/qr-scaner/').map((t) => t.slug)).toContain('qr-reader');
	});
});
