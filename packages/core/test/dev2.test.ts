import { describe, expect, it } from 'vitest';
import { toJsonPatch, canonicalJson, describeCron, jsonDiff, minifyHtml, nextCronRuns, parseCron } from '../src';

describe('jsonDiff', () => {
	it('lists added, removed and changed paths', () => {
		const a = { name: 'Ada', age: 36, tags: ['x', 'y'], address: { city: 'London' }, 'odd key': 1 };
		const b = { name: 'Ada', age: 37, tags: ['x'], address: { city: 'London', zip: 'N1' }, 'odd key': 1, extra: null };
		expect(jsonDiff(a, b)).toEqual([
			{ path: '$.age', pointer: '/age', kind: 'changed', before: 36, after: 37 },
			{ path: '$.tags[1]', pointer: '/tags/1', kind: 'removed', before: 'y' },
			{ path: '$.address.zip', pointer: '/address/zip', kind: 'added', after: 'N1' },
			{ path: '$.extra', pointer: '/extra', kind: 'added', after: null }
		]);
	});
	it('treats a type change as a change and can ignore array order', () => {
		expect(jsonDiff({ a: 1 }, { a: '1' })).toEqual([{ path: '$.a', pointer: '/a', kind: 'changed', before: 1, after: '1' }]);
		expect(jsonDiff([1, 2, 3], [3, 1, 2], { ignoreArrayOrder: true })).toEqual([]);
		expect(jsonDiff([1, 2, 3], [3, 1, 2])).toHaveLength(3);
		expect(jsonDiff({ 'a b': 1 }, {})[0].path).toBe('$["a b"]');
	});
	it('makes a JSON Patch that turns one document into the other', () => {
		const a = { list: [1, 2, 3, 4], 'a/b': 1, keep: true };
		const b = { list: [1, 9], 'a/b': 2, keep: true, add: { x: 1 } };
		const patch = toJsonPatch(jsonDiff(a, b));
		expect(patch).toEqual([
			{ op: 'replace', path: '/list/1', value: 9 },
			{ op: 'replace', path: '/a~1b', value: 2 },
			{ op: 'add', path: '/add', value: { x: 1 } },
			{ op: 'remove', path: '/list/3' },
			{ op: 'remove', path: '/list/2' }
		]);
		const doc = structuredClone(a) as Record<string, unknown>;
		for (const op of patch) {
			const parts = op.path.slice(1).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
			const last = parts.pop()!;
			const parent = parts.reduce<any>((o, k) => o[k], doc);
			if (op.op === 'remove') Array.isArray(parent) ? parent.splice(Number(last), 1) : delete parent[last];
			else parent[last] = op.value;
		}
		expect(doc).toEqual(b);
	});
	it('sorts keys canonically', () => {
		expect(canonicalJson({ b: 1, a: { d: 1, c: 2 } })).toBe('{"a":{"c":2,"d":1},"b":1}');
	});
});

describe('minifyHtml', () => {
	it('collapses whitespace but keeps inline spacing and pre blocks', () => {
		const html = `<!DOCTYPE html>
<html>
  <body>
    <!-- note -->
    <p>Hello   <b>big</b>   <i>world</i></p>
    <pre>  keep
   this  </pre>
    <script>  const a = 1;  </script>
  </body>
</html>`;
		expect(minifyHtml(html)).toBe('<!DOCTYPE html><html><body><p>Hello <b>big</b> <i>world</i></p><pre>  keep\n   this  </pre><script>  const a = 1;  </script></body></html>');
	});
	it('can keep comments and leaves conditional comments', () => {
		expect(minifyHtml('<div> <!-- x --> </div>', { removeComments: false })).toBe('<div><!-- x --></div>');
		expect(minifyHtml('<!--[if IE]><p>old</p><![endif]-->')).toBe('<!--[if IE]><p>old</p><![endif]-->');
	});
});

describe('cron', () => {
	it('parses fields, names and steps', () => {
		const c = parseCron('*/15 9-17 * JAN,jul mon-fri');
		expect([...c.minute.values]).toEqual([0, 15, 30, 45]);
		expect([...c.hour.values]).toHaveLength(9);
		expect([...c.month.values]).toEqual([1, 7]);
		expect([...c.dow.values]).toEqual([1, 2, 3, 4, 5]);
		expect([...parseCron('0 0 * * 7').dow.values]).toEqual([0]);
		expect([...parseCron('5/20 * * * *').minute.values]).toEqual([5, 25, 45]);
	});
	it('rejects bad expressions with a reason', () => {
		expect(() => parseCron('* * * *')).toThrow(/5 fields/);
		expect(() => parseCron('60 * * * *')).toThrow(/out of range/);
		expect(() => parseCron('*/0 * * * *')).toThrow(/above 0/);
		expect(() => parseCron('0 0 L * *')).toThrow(/Quartz/);
		expect(() => parseCron('@reboot')).toThrow(/starts/);
		expect(() => parseCron('5-1 * * * *')).toThrow(/backwards/);
	});
	it('describes common schedules', () => {
		expect(describeCron(parseCron('* * * * *'))).toBe('Every minute');
		expect(describeCron(parseCron('*/15 * * * *'))).toBe('Every 15 minutes');
		expect(describeCron(parseCron('30 9 * * 1-5'))).toBe('At 09:30, on Monday through Friday');
		expect(describeCron(parseCron('0 9,17 * * *'))).toBe('At 09:00 and 17:00');
		expect(describeCron(parseCron('5 * * * *'))).toBe('At minute 5 past every hour');
		expect(describeCron(parseCron('0 */6 * * *'))).toBe('At minute 0 past every 6 hours');
		expect(describeCron(parseCron('@monthly'))).toBe('At 00:00, on day 1 of the month');
		expect(describeCron(parseCron('0 12 1 1 *'))).toBe('At 12:00, on day 1 of the month, in January');
		expect(describeCron(parseCron('0 0 13 * 5'))).toBe('At 00:00, on day 13 of the month, or on Friday');
		expect(describeCron(parseCron('* 9 * * *'))).toBe('Every minute from 09:00 to 09:59');
	});
	it('finds the next runs', () => {
		const from = new Date(Date.UTC(2026, 0, 30, 10, 7, 30));
		const iso = (c: string, n = 3) => nextCronRuns(parseCron(c), from, n, true).map((d) => d.toISOString().slice(0, 16));
		expect(iso('*/15 * * * *')).toEqual(['2026-01-30T10:15', '2026-01-30T10:30', '2026-01-30T10:45']);
		expect(iso('0 0 31 * *')).toEqual(['2026-01-31T00:00', '2026-03-31T00:00', '2026-05-31T00:00']);
		expect(iso('0 0 29 2 *', 1)).toEqual(['2028-02-29T00:00']);
		expect(iso('0 9 * * mon', 2)).toEqual(['2026-02-02T09:00', '2026-02-09T09:00']);
		expect(iso('0 0 13 * 5', 3)).toEqual(['2026-02-06T00:00', '2026-02-13T00:00', '2026-02-20T00:00']);
		expect(nextCronRuns(parseCron('*/20 * * * * *'), from, 2, true).map((d) => d.toISOString().slice(11, 19))).toEqual(['10:07:40', '10:08:00']);
		expect(nextCronRuns(parseCron('0 0 30 2 *'), from, 3, true)).toEqual([]);
	});
});
