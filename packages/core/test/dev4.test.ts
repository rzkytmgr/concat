import { describe, expect, it } from 'vitest';
import { dominantColors, gradientCss, parseUrl, withParams } from '../src';

describe('parseUrl', () => {
	it('splits a full URL and decodes parts', () => {
		const u = parseUrl('https://ada:p%40ss@Example.com:8443/a%20b/c?q=caf%C3%A9&tag=1&tag=2&empty=#sec%201');
		expect(u.hostname).toBe('example.com');
		expect([u.username, u.password, u.port, u.defaultPort]).toEqual(['ada', 'p@ss', '8443', false]);
		expect(u.segments).toEqual(['a b', 'c']);
		expect(u.params).toEqual([['q', 'café'], ['tag', '1'], ['tag', '2'], ['empty', '']]);
		expect(u.hash).toBe('sec 1');
		expect(u.origin).toBe('https://example.com:8443');
	});
	it('assumes https when the scheme is missing and reports IDN hosts', () => {
		const u = parseUrl('bücher.de/x');
		expect(u.assumedScheme).toBe(true);
		expect(u.hostname).toBe('xn--bcher-kva.de');
		expect(parseUrl('https://bücher.de').idn).toBe('bücher.de');
		expect(parseUrl('https://example.com:443').defaultPort).toBe(true);
		expect(() => parseUrl('http://exa mple.com')).toThrow();
	});
	it('rebuilds the query string', () => {
		expect(withParams('https://x.io/p?a=1#h', [['b', 'two words'], ['c', 'é']])).toBe('https://x.io/p?b=two+words&c=%C3%A9#h');
		expect(withParams('https://x.io/p?a=1', [], '')).toBe('https://x.io/p');
	});
});

describe('gradientCss', () => {
	const stops = [
		{ color: '#ff0000', pos: 100 },
		{ color: '#0000ff', pos: 0 }
	];
	it('writes each type', () => {
		expect(gradientCss({ type: 'linear', angle: 90, shape: 'circle', x: 50, y: 50, stops })).toBe('linear-gradient(90deg, #0000ff 0%, #ff0000 100%)');
		expect(gradientCss({ type: 'radial', angle: 0, shape: 'circle', x: 20, y: 30, stops })).toBe('radial-gradient(circle at 20% 30%, #0000ff 0%, #ff0000 100%)');
		expect(gradientCss({ type: 'conic', angle: 45, shape: 'circle', x: 50, y: 50, stops, repeating: true })).toBe('repeating-conic-gradient(from 45deg, #0000ff 0%, #ff0000 100%)');
	});
});

describe('dominantColors', () => {
	it('finds the main colors and their shares', () => {
		const px = new Uint8ClampedArray(100 * 4);
		for (let i = 0; i < 100; i++) {
			const c = i < 70 ? [200, 10, 10, 255] : i < 95 ? [10, 10, 200, 255] : [0, 0, 0, 0];
			px.set(c, i * 4);
		}
		const s = dominantColors(px, 4);
		expect(s[0].hex).toBe('#c80a0a');
		expect(s[0].share).toBeCloseTo(70 / 95, 5);
		expect(s[1].hex).toBe('#0a0ac8');
		expect(s).toHaveLength(2);
		expect(dominantColors(new Uint8ClampedArray(8))).toEqual([]);
	});
});

describe('parseUrl hosts', () => {
	it('rejects spaces in the host', () => {
		expect(() => parseUrl('https://exa mple.com/x')).toThrow(/space/);
		expect(parseUrl('https://example.com/a b').pathname).toBe('/a%20b');
	});
});
