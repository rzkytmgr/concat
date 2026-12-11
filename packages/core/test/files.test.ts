import { describe, expect, it } from 'vitest';
import { gzipSync, zipSync, strToU8 } from 'fflate';
import {
	chunkPages, cleanPath, describePages, detectArchive, makeArchive, openArchive, parsePageRanges, readTar, uniqueNames, writeTar
} from '../src/files';

const text = (s: string) => new TextEncoder().encode(s);
const read = (b: Uint8Array) => new TextDecoder().decode(b);

describe('paths', () => {
	it('drops traversal and empty segments', () => {
		expect(cleanPath('../../etc/passwd')).toBe('etc/passwd');
		expect(cleanPath('a\\b/./c//d.txt')).toBe('a/b/c/d.txt');
		expect(cleanPath('/')).toBe('');
	});
	it('numbers duplicate names before the extension', () => {
		expect(uniqueNames(['a.txt', 'a.txt', 'a.txt', 'dir/b', 'dir/b'])).toEqual(['a.txt', 'a (2).txt', 'a (3).txt', 'dir/b', 'dir/b (2)']);
	});
});

describe('tar', () => {
	it('round-trips short, prefixed and very long paths', () => {
		const deep = `${'folder/'.repeat(20)}file.txt`;
		const long = `${'x'.repeat(130)}.txt`;
		const files = [
			{ name: 'hello.txt', data: text('hi there') },
			{ name: deep, data: text('deep') },
			{ name: long, data: text('long') },
			{ name: 'empty.bin', data: new Uint8Array(0) },
			{ name: 'big.bin', data: new Uint8Array(1500).map((_, i) => i & 255) }
		];
		const tar = writeTar(files);
		expect(tar.length % 512).toBe(0);
		const back = readTar(tar);
		expect(back.skipped).toBe(0);
		expect(back.files.map((f) => f.name)).toEqual(files.map((f) => f.name));
		back.files.forEach((f, i) => expect(f.data).toEqual(files[i].data));
	});
	it('keeps UTF-8 names', () => {
		const tar = writeTar([{ name: 'café/ünïcode — 日本.txt', data: text('ok') }]);
		expect(readTar(tar).files[0].name).toBe('café/ünïcode — 日本.txt');
	});
	it('rejects a damaged header', () => {
		const tar = writeTar([{ name: 'a.txt', data: text('a') }]);
		tar[10] ^= 0xff;
		expect(() => readTar(tar)).toThrow(/checksum/);
	});
	it('reads GNU long-name records', () => {
		const name = `${'n'.repeat(150)}.txt`;
		const longHeader = writeTar([{ name: '././@LongLink', data: text(name + '\0') }]).slice(0, 1024);
		longHeader[156] = 'L'.charCodeAt(0);
		let sum = 0;
		for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : longHeader[i];
		longHeader.set(text(sum.toString(8).padStart(6, '0') + '\0 '), 148);
		const body = writeTar([{ name: 'short', data: text('content') }]);
		const tar = new Uint8Array(longHeader.length + body.length);
		tar.set(longHeader);
		tar.set(body, longHeader.length);
		const files = readTar(tar).files;
		expect(files).toHaveLength(1);
		expect(files[0].name).toBe(name);
		expect(read(files[0].data)).toBe('content');
	});
});

describe('archives', () => {
	const files = [
		{ name: 'docs/readme.md', data: text('# Readme') },
		{ name: 'docs/readme.md', data: text('second') },
		{ name: 'data.csv', data: text('a,b\n1,2') }
	];

	it('detects formats from bytes', () => {
		expect(detectArchive(zipSync({ a: strToU8('x') }))).toBe('zip');
		expect(detectArchive(gzipSync(strToU8('x')))).toBe('gz');
		expect(detectArchive(writeTar([{ name: 'a', data: text('x') }]))).toBe('tar');
		expect(detectArchive(text('just some text that is not an archive'))).toBeNull();
	});

	for (const kind of ['zip', 'tar', 'tar.gz'] as const) {
		it(`round-trips ${kind}`, () => {
			const out = openArchive(makeArchive(files, kind), `x.${kind}`);
			expect(out.kind).toBe(kind);
			expect(out.files.map((f) => f.name).sort()).toEqual(['data.csv', 'docs/readme (2).md', 'docs/readme.md']);
			expect(read(out.files.find((f) => f.name === 'docs/readme (2).md')!.data)).toBe('second');
		});
	}

	it('stores zip entries uncompressed at level 0', () => {
		const data = text('a'.repeat(5000));
		expect(makeArchive([{ name: 'a.txt', data }], 'zip', 0).length).toBeGreaterThan(5000);
		expect(makeArchive([{ name: 'a.txt', data }], 'zip', 9).length).toBeLessThan(500);
	});

	it('gzips a single file and names it from the archive', () => {
		const gz = makeArchive([{ name: 'notes.txt', data: text('hello') }], 'gz');
		const out = openArchive(gz, 'notes.txt.gz');
		expect(out).toMatchObject({ kind: 'gz', skipped: 0 });
		expect(out.files[0].name).toBe('notes.txt');
		expect(read(out.files[0].data)).toBe('hello');
		expect(() => makeArchive(files, 'gz')).toThrow(/exactly one/);
		expect(openArchive(gz, 'renamed.gz').files[0].name).toBe('notes.txt');
		expect(openArchive(gzipSync(text('x')), 'logs.tgz').files[0].name).toBe('logs.tar');
	});

	it('skips folder entries and unsafe paths in zips', () => {
		const zip = zipSync({ 'dir/': new Uint8Array(0), '../evil.txt': strToU8('x'), 'dir/ok.txt': strToU8('ok') });
		expect(openArchive(zip).files.map((f) => f.name).sort()).toEqual(['dir/ok.txt', 'evil.txt']);
	});

	it('explains files it cannot open', () => {
		expect(() => openArchive(text('nope'))).toThrow(/doesn’t look like/);
		const zip = zipSync({ 'a.txt': strToU8('a'.repeat(300)) });
		expect(() => openArchive(zip.slice(0, 60))).toThrow();
	});
});

describe('page ranges', () => {
	it('reads single pages, ranges and open ends', () => {
		expect(parsePageRanges('1-3, 5, 8-', 10).groups).toEqual([[1, 2, 3], [5], [8, 9, 10]]);
		expect(parsePageRanges('-2; last', 6).groups).toEqual([[1, 2], [6]]);
		expect(parsePageRanges('4-2', 5).groups).toEqual([[4, 3, 2]]);
		expect(parsePageRanges('2 to 3', 5).groups).toEqual([[2, 3]]);
	});
	it('explains mistakes', () => {
		expect(parsePageRanges('', 3).error).toMatch(/Type the pages/);
		expect(parsePageRanges('0', 3).error).toMatch(/start at 1/);
		expect(parsePageRanges('2-9', 3).error).toMatch(/last page \(3\)/);
		expect(parsePageRanges('abc', 3).error).toMatch(/isn’t a page/);
	});
	it('chunks and describes pages', () => {
		expect(chunkPages(7, 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
		expect(chunkPages(2, 0)).toEqual([[1], [2]]);
		expect(describePages([1, 2, 3, 5, 7, 8])).toBe('1-3, 5, 7-8');
		expect(describePages([])).toBe('none');
	});
});
