import { describe, expect, it } from 'vitest';
import {
	apiKey,
	contrastRatio,
	crc32,
	colorScale,
	detectBrand,
	fakeRows,
	formatCardNumber,
	formatJson,
	generateCard,
	gitignore,
	guessAlign,
	harmony,
	htaccess,
	inferSchema,
	lorem,
	luhnValid,
	metaTags,
	nanoid,
	parseColor,
	parseDelimited,
	parseJson,
	locateJsonError,
	parseTable,
	robotsCheck,
	robotsTxt,
	rowsToCsv,
	rowsToSql,
	seededRng,
	seedFrom,
	toHex,
	toHslString,
	toMarkdownTable,
	toOklchString,
	toRgbString,
	ulid,
	utf8Encode,
	verifyApiKeyChecksum
} from '../src/index';

describe('lorem', () => {
	it('starts with the classic sentence and counts units', () => {
		const p = lorem({ unit: 'paragraphs', count: 3, rng: seededRng(1) });
		expect(p.startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit.')).toBe(true);
		expect(p.split('\n\n')).toHaveLength(3);
		expect(lorem({ unit: 'words', count: 4, rng: seededRng(1) })).toBe('Lorem ipsum dolor sit');
		expect(lorem({ unit: 'words', count: 7, classicStart: false, rng: seededRng(2) }).split(' ')).toHaveLength(7);
		expect(lorem({ unit: 'sentences', count: 5, rng: seededRng(3) }).match(/\./g)).toHaveLength(5);
	});
	it('wraps paragraphs in <p> when asked', () => {
		expect(lorem({ unit: 'paragraphs', count: 2, html: true, rng: seededRng(4) })).toMatch(/^<p>.*<\/p>\n<p>.*<\/p>$/);
	});
});

describe('test cards', () => {
	it('knows Luhn and brands', () => {
		expect(luhnValid('4242 4242 4242 4242')).toBe(true);
		expect(luhnValid('4242424242424241')).toBe(false);
		expect(detectBrand('378282246310005')?.name).toBe('American Express');
		expect(detectBrand('2223003122003222')?.name).toBe('Mastercard');
		expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
	});
	it('generates valid numbers for every brand', () => {
		const rng = seededRng(7);
		for (const id of ['visa', 'mastercard', 'amex', 'discover', 'jcb', 'diners', 'unionpay']) {
			for (let i = 0; i < 20; i++) {
				const c = generateCard(id, rng, new Date(2026, 0, 1));
				expect(luhnValid(c.number)).toBe(true);
				expect(detectBrand(c.number)?.id).toBe(id);
				expect(c.expiry).toMatch(/^(0[1-9]|1[0-2])\/(2[7-9]|3[01])$/);
			}
		}
	});
});

describe('fake data', () => {
	it('is repeatable with a seed and keeps a row consistent', () => {
		const a = fakeRows(['fullName', 'email', 'ipv4', 'phone'], 5, seededRng(seedFrom('fixture')));
		const b = fakeRows(['fullName', 'email', 'ipv4', 'phone'], 5, seededRng(seedFrom('fixture')));
		expect(a).toEqual(b);
		for (const r of a) {
			const first = String(r.fullName).split(' ')[0].normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
			expect(String(r.email).startsWith(first)).toBe(true);
			expect(r.email).toMatch(/@example\.(com|net|org)$/);
			expect(r.ipv4).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\./);
			expect(r.phone).toMatch(/-555-01\d\d$/);
		}
	});
	it('writes CSV and SQL with escaping', () => {
		const rows = [{ name: "O'Neil, Jr", n: 3, ok: true }];
		expect(rowsToCsv(rows, ['name', 'n', 'ok'])).toBe('name,n,ok\n"O\'Neil, Jr",3,true');
		expect(rowsToSql(rows, ['name', 'n', 'ok'], 'people')).toBe(
			"INSERT INTO people (name, n, ok) VALUES\n  ('O''Neil, Jr', 3, TRUE);"
		);
	});
});

describe('keys and ids', () => {
	it('crc32 matches the standard check value', () => {
		expect(crc32(utf8Encode('123456789')).toString(16)).toBe('cbf43926');
	});
	it('builds prefixed keys with a checksum', () => {
		const k = apiKey({ prefix: 'sk_test_', bits: 128, encoding: 'base62', checksum: true });
		expect(k).toMatch(/^sk_test_[0-9A-Za-z]{22}[0-9A-Za-z]{6}$/);
		expect(verifyApiKeyChecksum(k)).toBe(true);
		expect(verifyApiKeyChecksum(k.slice(0, -1) + (k.endsWith('a') ? 'b' : 'a'))).toBe(false);
		expect(apiKey({ bits: 256, encoding: 'hex' })).toMatch(/^[0-9a-f]{64}$/);
		expect(() => apiKey({ prefix: 'bad prefix', bits: 64, encoding: 'hex' })).toThrow();
	});
	it('ULID and nanoid shapes', () => {
		const u = ulid(1469918176385);
		expect(u.slice(0, 10)).toBe('01ARYZ6S41');
		expect(u).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
		expect(nanoid()).toMatch(/^[A-Za-z0-9_-]{21}$/);
	});
});

describe('tables', () => {
	it('parses quoted CSV', () => {
		expect(parseDelimited('a,b\n"x, y","say ""hi"""\n')).toEqual([
			['a', 'b'],
			['x, y', 'say "hi"']
		]);
	});
	it('reads TSV from a spreadsheet and writes an aligned Markdown table', () => {
		const t = parseTable('Name\tQty\nApple\t3\nPear|ish\t12');
		expect(t.source).toBe('tsv');
		const md = toMarkdownTable(t.rows, { align: guessAlign(t.rows) });
		expect(md).toBe(
			['| Name      | Qty |', '| --------- | --: |', '| Apple     |   3 |', '| Pear\\|ish |  12 |'].join('\n')
		);
	});
	it('reformats an existing Markdown table and keeps its alignment', () => {
		const t = parseTable('|a|b|\n|:-:|--|\n|1|22|');
		expect(t.source).toBe('markdown');
		expect(t.align).toEqual(['center', 'none']);
		expect(toMarkdownTable(t.rows, { align: t.align })).toBe('|  a  | b   |\n| :-: | --- |\n|  1  | 22  |');
	});
});

describe('json', () => {
	it('formats and sorts', () => {
		expect(formatJson('{"b":1,"a":[1,2]}', { indent: 2, sortKeys: true })).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "b": 1\n}');
		expect(formatJson('{ "a" : 1 }', { indent: 0 })).toBe('{"a":1}');
	});
	it('reports line and column', () => {
		expect(() => parseJson('{\n  "a": 1,\n}')).toThrow(/line 3, column 1/);
	});
	it('finds the error when JSON.parse gives no position', () => {
		expect(locateJsonError('{\n  "b": [1, 2,],\n  "c": true\n}')).toBe(15);
		expect(() => parseJson('{\n  "b": [1, 2,],\n  "c": true\n}')).toThrow(/^Unexpected token '\]' at line 2, column 14\.$/);
		expect(locateJsonError('{"a": tru}')).toBe(9);
		expect(locateJsonError('[1, 2] x')).toBe(7);
		expect(locateJsonError('{"a": "x\\q"}')).toBe(9);
		expect(locateJsonError('{"a": [1, {"b": null}], "c": "\\u00e9"}')).toBeUndefined();
		expect(locateJsonError('')).toBe(0);
	});
	it('infers a schema from samples', () => {
		const s = inferSchema(
			[
				{ id: 1, email: 'a@example.com', tags: ['x'], score: 1 },
				{ id: 2, email: 'b@example.com', tags: [], score: 2.5, note: null }
			],
			{ required: true, formats: true }
		);
		expect(s).toEqual({
			$schema: 'https://json-schema.org/draft/2020-12/schema',
			type: 'array',
			items: {
				type: 'object',
				properties: {
					id: { type: 'integer' },
					email: { type: 'string', format: 'email' },
					tags: { type: 'array', items: { type: 'string' } },
					score: { type: 'number' },
					note: { type: 'null' }
				},
				required: ['id', 'email', 'tags', 'score']
			}
		});
	});
});

describe('color', () => {
	it('parses and converts', () => {
		const c = parseColor('#1e90ff');
		expect(toRgbString(c)).toBe('rgb(30 144 255)');
		expect(toHslString(c)).toBe('hsl(209.6 100% 55.9%)');
		expect(toHex(parseColor('rgb(30 144 255 / 50%)'))).toBe('#1e90ff80');
		expect(toHex(parseColor('hsl(0, 100%, 50%)'))).toBe('#ff0000');
		expect(toHex(parseColor('#abc'))).toBe('#aabbcc');
		expect(toHex(parseColor(toOklchString(c)))).toBe('#1e90ff');
		expect(() => parseColor('banana')).toThrow();
	});
	it('computes WCAG contrast', () => {
		expect(contrastRatio(parseColor('#000'), parseColor('#fff'))).toBeCloseTo(21, 5);
		expect(contrastRatio(parseColor('#777'), parseColor('#fff'))).toBeCloseTo(4.48, 2);
	});
	it('builds an 11-step scale from light to dark, and harmonies', () => {
		const s = colorScale(parseColor('#1e90ff'));
		expect(s.map((x) => x.step)).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
		const lum = s.map((x) => contrastRatio(parseColor(x.hex), parseColor('#000')));
		for (let i = 1; i < lum.length; i++) expect(lum[i]).toBeLessThan(lum[i - 1]);
		expect(harmony(parseColor('#1e90ff'), 'triadic')).toHaveLength(3);
		expect(harmony(parseColor('#1e90ff'), 'complementary')[0]).toBe('#1e90ff');
	});
});

describe('web config', () => {
	it('meta tags escape values', () => {
		const m = metaTags({ title: 'A "quoted" <title>', description: 'd', image: 'https://example.com/a.png' });
		expect(m).toContain('<title>A "quoted" &lt;title></title>');
		expect(m).toContain('<meta property="og:title" content="A &quot;quoted&quot; &lt;title>" />');
		expect(m).toContain('content="summary_large_image"');
	});
	it('robots.txt output and matching', () => {
		const opts = {
			groups: [
				{ userAgents: ['*'], allow: ['/admin/public'], disallow: ['/admin', '/*.pdf$'] },
				{ userAgents: ['GPTBot'], allow: [], disallow: ['/'] }
			],
			sitemaps: ['https://example.com/sitemap.xml']
		};
		expect(robotsTxt(opts)).toBe(
			'User-agent: *\nDisallow: /admin\nDisallow: /*.pdf$\nAllow: /admin/public\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://example.com/sitemap.xml\n'
		);
		expect(robotsCheck(opts, 'Googlebot', '/admin/users').allowed).toBe(false);
		expect(robotsCheck(opts, 'Googlebot', '/admin/public/x').allowed).toBe(true);
		expect(robotsCheck(opts, 'Googlebot', '/files/a.pdf').allowed).toBe(false);
		expect(robotsCheck(opts, 'Googlebot', '/files/a.pdf?x').allowed).toBe(true);
		expect(robotsCheck(opts, 'Mozilla/5.0 (compatible; GPTBot/1.0)', '/blog')).toMatchObject({ allowed: false, rule: 'Disallow: /' });
	});
	it('htaccess only includes what was asked for', () => {
		expect(htaccess({})).toBe('');
		const h = htaccess({ https: true, www: 'remove', noIndexes: true });
		expect(h).toContain('RewriteCond %{HTTPS} off');
		expect(h).toContain('RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]');
		expect(h).toContain('Options -Indexes');
		expect(h).not.toContain('mod_deflate');
	});
	it('gitignore dedupes across templates', () => {
		const g = gitignore(['node', 'sveltekit', 'env'], 'secrets/\nnode_modules/');
		expect(g.match(/^dist\/$/gm)).toHaveLength(1);
		expect(g.match(/^node_modules\/$/gm)).toHaveLength(1);
		expect(g).toContain('# Project\nsecrets/');
		expect(g.indexOf('# Node')).toBeLessThan(g.indexOf('# SvelteKit'));
	});
});
