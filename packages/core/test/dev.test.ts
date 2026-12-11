import { describe, expect, it } from 'vitest';
import {
	convertData,
	decodeJwt,
	detectDataFormat,
	diffText,
	parseCidr,
	parseData,
	regexReplace,
	runRegex,
	splitSubnet,
	unifiedDiff
} from '../src';

describe('diffText', () => {
	it('pairs changed lines and counts them', () => {
		const r = diffText('a\nb\nc\n', 'a\nB\nc\nd\n');
		expect(r.added).toBe(2);
		expect(r.removed).toBe(1);
		expect(r.rows.map((x) => x.kind)).toEqual(['same', 'change', 'same', 'add']);
		const ch = r.rows[1];
		expect(ch.left?.no).toBe(2);
		expect(ch.right?.text).toBe('B');
		expect(r.rows[3].right?.no).toBe(4);
	});
	it('reports identical text', () => {
		expect(diffText('x\ny', 'x\ny').identical).toBe(true);
		expect(diffText('x  y', 'x y', { ignoreWhitespace: true }).identical).toBe(true);
		expect(diffText('Hello', 'hello', { ignoreCase: true }).identical).toBe(true);
	});
	it('handles a missing trailing newline and CRLF', () => {
		expect(diffText('a\r\nb', 'a\nb').identical).toBe(true);
		const r = diffText('one', 'one\ntwo');
		expect(r.rows.at(-1)?.kind).not.toBe('same');
	});
	it('does word and character modes', () => {
		const w = diffText('the quick fox', 'the slow fox', { mode: 'word' });
		expect(w.parts.filter((p) => p.kind !== 'same').map((p) => p.text)).toEqual(['quick', 'slow']);
		const c = diffText('abc', 'abd', { mode: 'char' });
		expect(c.added).toBe(1);
		expect(c.removed).toBe(1);
	});
	it('makes a unified patch', () => {
		const p = unifiedDiff('a\nb\n', 'a\nc\n');
		expect(p).toContain('--- original');
		expect(p).toContain('-b');
		expect(p).toContain('+c');
		expect(p).not.toContain('====');
	});
});

describe('runRegex', () => {
	it('finds all matches with groups when global', () => {
		const r = runRegex('(?<y>\\d{4})-(\\d{2})', 'g', 'x 2024-05 and 1999-12');
		expect(r.matches.map((m) => m.text)).toEqual(['2024-05', '1999-12']);
		expect(r.matches[0].named).toEqual({ y: '2024' });
		expect(r.matches[1].groups).toEqual(['1999', '12']);
		expect(r.matches[0].index).toBe(2);
		expect(r.groupNames).toEqual(['y']);
	});
	it('returns one match without g, and survives empty matches', () => {
		expect(runRegex('a', '', 'aaa').matches).toHaveLength(1);
		expect(runRegex('x*', 'g', 'ab').matches).toHaveLength(3);
	});
	it('caps the number of matches', () => {
		const r = runRegex('.', 'g', 'a'.repeat(50), 10);
		expect(r.matches).toHaveLength(10);
		expect(r.truncated).toBe(true);
	});
	it('gives a short error for a broken pattern', () => {
		expect(() => runRegex('(a', 'g', 'a')).toThrow(/Unterminated group/);
		expect(() => runRegex('a', 'gg', 'a')).toThrow();
	});
	it('replaces with group references', () => {
		expect(regexReplace('(\\w+)@(\\w+)', 'g', 'ada@home lin@work', '$2:$1')).toBe('home:ada work:lin');
	});
});

const b64u = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('decodeJwt', () => {
	const now = Date.UTC(2026, 0, 1) / 1000;
	const tok = (payload: object, header: object = { alg: 'HS256', typ: 'JWT' }) => `${b64u(header)}.${b64u(payload)}.c2ln`;

	it('decodes header, payload and times', () => {
		const d = decodeJwt(`Bearer ${tok({ sub: '42', name: 'Ada Ł', iat: now - 60, exp: now + 3600 })}`, now * 1000);
		expect(d.header.alg).toBe('HS256');
		expect((d.payload as { name: string }).name).toBe('Ada Ł');
		expect(d.times.map((t) => t.claim)).toEqual(['iat', 'exp']);
		expect(d.status).toBe('valid');
		expect(d.warnings).toEqual([]);
	});
	it('flags expired, not-yet-valid and unsigned tokens', () => {
		expect(decodeJwt(tok({ exp: now - 1 }), now * 1000).status).toBe('expired');
		expect(decodeJwt(tok({ nbf: now + 100, exp: now + 200 }), now * 1000).status).toBe('not-yet');
		const none = decodeJwt(`${b64u({ alg: 'none' })}.${b64u({ a: 1 })}.`, now * 1000);
		expect(none.warnings.join(' ')).toMatch(/unsigned/);
		expect(none.warnings.join(' ')).toMatch(/never expires/);
	});
	it('explains malformed tokens', () => {
		expect(() => decodeJwt('abc.def')).toThrow(/three parts/);
		expect(() => decodeJwt('a!b.c.d')).toThrow(/base64url/);
		expect(() => decodeJwt(`${Buffer.from('hi').toString('base64url')}.e30.x`)).toThrow(/not JSON/);
	});
	it('reads only the header of a JWE', () => {
		const d = decodeJwt(`${b64u({ alg: 'RSA-OAEP', enc: 'A256GCM' })}.a.b.c.d`);
		expect(d.kind).toBe('jwe');
		expect(d.payload).toBeNull();
	});
});

describe('data conversion', () => {
	it('detects formats', () => {
		expect(detectDataFormat('{"a":1}')).toBe('json');
		expect(detectDataFormat('<a>1</a>')).toBe('xml');
		expect(detectDataFormat('name: ada\nage: 3')).toBe('yaml');
		expect(detectDataFormat('name,age\nada,3\nlin,4')).toBe('csv');
	});
	it('round-trips JSON and YAML', () => {
		const json = '{"name":"concat","tags":["a","b"],"n":1.5,"ok":true,"none":null,"nested":{"x":"yes"}}';
		const yaml = convertData(json, 'json', 'yaml');
		expect(yaml).toContain('tags:\n  - a');
		expect(yaml).toContain('x: "yes"');
		expect(parseData(yaml, 'yaml')).toEqual(JSON.parse(json));
	});
	it('reports YAML errors and supports several documents', () => {
		expect(() => parseData('a: [1, 2', 'yaml')).toThrow();
		expect(parseData('a: 1\n---\nb: 2', 'yaml')).toEqual([{ a: 1 }, { b: 2 }]);
	});
	it('converts CSV to objects and back, with nesting and quoting', () => {
		const data = parseData('name,age,address.city\nAda,36,London\n"Lin, Jr",,"Rome"', 'csv');
		expect(data).toEqual([
			{ name: 'Ada', age: 36, address: { city: 'London' } },
			{ name: 'Lin, Jr', age: '', address: { city: 'Rome' } }
		]);
		expect(convertData(JSON.stringify(data), 'json', 'csv')).toBe('name,age,address.city\nAda,36,London\n"Lin, Jr",,Rome');
		expect(parseData('id\n007', 'csv', { inferTypes: false })).toEqual([{ id: '007' }]);
		expect(parseData('id\n007', 'csv')).toEqual([{ id: '007' }]);
	});
	it('converts XML both ways', () => {
		const v = parseData('<?xml version="1.0"?><book id="7"><title>Dune</title><tag>a</tag><tag>b</tag></book>', 'xml');
		expect(v).toEqual({ book: { '@id': '7', title: 'Dune', tag: ['a', 'b'] } });
		const xml = convertData('[{"a":1},{"a":2}]', 'json', 'xml');
		expect(xml).toContain('<root>');
		expect(xml).toContain('<item>');
		expect(xml).toContain('<a>2</a>');
		expect(() => parseData('<a><b></a>', 'xml')).toThrow(/line 1/);
		expect(convertData('{"1bad key":true}', 'json', 'xml')).toContain('<_1bad_key>');
	});
	it('turns a wrapped list into CSV rows', () => {
		expect(convertData('{"users":[{"a":1},{"a":2,"b":[1,2]}]}', 'json', 'csv')).toBe('a,b\n1,\n2,1; 2');
	});
});

describe('parseCidr', () => {
	it('works out an IPv4 /24', () => {
		const s = parseCidr('192.168.1.130/24');
		expect(s.network).toBe('192.168.1.0');
		expect(s.broadcast).toBe('192.168.1.255');
		expect(s.first).toBe('192.168.1.1');
		expect(s.last).toBe('192.168.1.254');
		expect(s.netmask).toBe('255.255.255.0');
		expect(s.wildcard).toBe('0.0.0.255');
		expect(s.usable).toBe(254n);
		expect(s.kind).toMatch(/Private/);
		expect(s.reverse).toBe('130.1.168.192.in-addr.arpa');
	});
	it('accepts a dotted netmask and handles /31 and /32', () => {
		expect(parseCidr('10.0.0.5 255.255.252.0').prefix).toBe(22);
		const p31 = parseCidr('10.0.0.1/31');
		expect([p31.first, p31.last, p31.usable]).toEqual(['10.0.0.0', '10.0.0.1', 2n]);
		expect(parseCidr('8.8.8.8').usable).toBe(1n);
		expect(parseCidr('8.8.8.8').kind).toBe('Public');
		expect(parseCidr('0.0.0.0/0').total).toBe(4294967296n);
	});
	it('rejects bad input', () => {
		expect(() => parseCidr('256.1.1.1/8')).toThrow(/not a valid/);
		expect(() => parseCidr('10.0.0.0/33')).toThrow(/up to \/32/);
		expect(() => parseCidr('10.0.0.0 255.0.255.0')).toThrow(/ones followed by zeros/);
		expect(() => parseCidr('1:2:3:4:5:6:7:8:9')).toThrow();
		expect(() => parseCidr('1::2::3')).toThrow();
	});
	it('works out IPv6 ranges and compresses addresses', () => {
		const s = parseCidr('2001:0DB8:0000:0000:0000:ff00:0042:8329/48');
		expect(s.address).toBe('2001:db8::ff00:42:8329');
		expect(s.network).toBe('2001:db8::');
		expect(s.last).toBe('2001:db8:0:ffff:ffff:ffff:ffff:ffff');
		expect(s.total).toBe(1n << 80n);
		expect(s.kind).toBe('Documentation');
		expect(parseCidr('::1').kind).toBe('Loopback');
		expect(parseCidr('fe80::1/64').kind).toBe('Link-local');
		expect(parseCidr('::ffff:192.0.2.1').address).toBe('::ffff:c000:201');
		expect(parseCidr('1:0:0:2:0:0:0:3').address).toBe('1:0:0:2::3');
		expect(parseCidr('2001:db8::1').expanded).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
	});
	it('splits into smaller subnets', () => {
		const r = splitSubnet(parseCidr('10.0.0.0/24'), 26);
		expect(r.list).toEqual(['10.0.0.0/26', '10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/26']);
		expect(splitSubnet(parseCidr('10.0.0.0/8'), 24, 3).count).toBe(65536n);
	});
});
