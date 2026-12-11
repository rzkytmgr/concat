import { describe, expect, it } from 'vitest';
import {
	binaryToText,
	bitLength,
	bytesToHex,
	bytesToNumber,
	cleanWhitespace,
	codesToText,
	convertCase,
	groupDigits,
	hexToBytes,
	numberToBytes,
	parseInteger,
	processLines,
	repeatText,
	reverseText,
	slugify,
	splitWords,
	textStats,
	textToBinary,
	textToCodes
} from '../src/index';

describe('case conversion', () => {
	it('splits words from any style', () => {
		expect(splitWords('XMLHttpRequest')).toEqual(['XML', 'Http', 'Request']);
		expect(splitWords('user_id-value.name')).toEqual(['user', 'id', 'value', 'name']);
		expect(splitWords('parseJSON2Data')).toEqual(['parse', 'JSON2', 'Data']);
	});

	it.each([
		['camel', 'helloWorldFooBar'],
		['pascal', 'HelloWorldFooBar'],
		['snake', 'hello_world_foo_bar'],
		['constant', 'HELLO_WORLD_FOO_BAR'],
		['kebab', 'hello-world-foo-bar'],
		['dot', 'hello.world.foo.bar'],
		['path', 'hello/world/foo/bar']
	] as const)('%s', (style, expected) => {
		expect(convertCase('Hello world, fooBar', style)).toBe(expected);
	});

	it('title and sentence keep punctuation', () => {
		expect(convertCase('the QUICK brown-fox. jumps over', 'title')).toBe('The Quick Brown-Fox. Jumps Over');
		expect(convertCase('the QUICK fox. jumps! over? yes', 'sentence')).toBe('The quick fox. Jumps! Over? Yes');
	});
});

describe('slugify', () => {
	it('strips accents and punctuation', () => {
		expect(slugify('  Crème Brûlée & Straße: 10 Tips!  ')).toBe('creme-brulee-and-strasse-10-tips');
	});
	it('respects separator, case and length', () => {
		expect(slugify('Hello Big World', { separator: '_', lowercase: false })).toBe('Hello_Big_World');
		expect(slugify('one two three four', { maxLength: 12 })).toBe('one-two');
	});
	it('can keep non-Latin letters', () => {
		expect(slugify('Привет мир', { asciiOnly: false })).toBe('привет-мир');
		expect(slugify('Привет мир')).toBe('');
	});
});

describe('reverse', () => {
	it('keeps graphemes whole', () => {
		expect(reverseText('ab👍🏽é', 'characters')).toBe('é👍🏽ba');
	});
	it('reverses words per line and lines', () => {
		expect(reverseText('one two  three\nfour five', 'words')).toBe('three two  one\nfive four');
		expect(reverseText('a\nb\nc', 'lines')).toBe('c\nb\na');
	});
});

describe('lines', () => {
	const input = 'b10\nB2\na\n\nb2\na';
	it('sorts and dedupes', () => {
		expect(processLines(input, { order: 'az', unique: true, removeEmpty: true })).toBe('a\nb10\nb2\nB2');
		expect(processLines(input, { order: 'natural', unique: true, ignoreCase: true, removeEmpty: true })).toBe('a\nB2\nb10');
		expect(processLines('aa\nb\nccc', { order: 'length' })).toBe('b\naa\nccc');
	});
	it('shuffle keeps the same lines', () => {
		const out = processLines('1\n2\n3\n4\n5', { order: 'shuffle' });
		expect(out.split('\n').sort()).toEqual(['1', '2', '3', '4', '5']);
	});
});

describe('whitespace', () => {
	const text = '  a   b\t\tc  \n\n\n  d  e  ';
	it('trims and collapses', () => {
		expect(cleanWhitespace(text, { trimLines: true, collapseSpaces: true, squeezeEmptyLines: true })).toBe('a b c\n\nd e');
	});
	it('removes empty lines, joins, strips all', () => {
		expect(cleanWhitespace(text, { trimLines: true, removeEmptyLines: true })).toBe('a   b\t\tc\nd  e');
		expect(cleanWhitespace(text, { joinLines: true, collapseSpaces: true })).toBe('a b c d e');
		expect(cleanWhitespace(text, { removeAll: true })).toBe('abcde');
		expect(cleanWhitespace('\tx', { tabsToSpaces: 2 })).toBe('  x');
	});
});

describe('repeat', () => {
	it('repeats with a separator', () => {
		expect(repeatText('ab', 3, ', ')).toBe('ab, ab, ab');
		expect(repeatText('x', 0)).toBe('');
	});
	it('refuses huge output', () => {
		expect(() => repeatText('abcdefghij', 1_000_000)).toThrow(/limit/);
	});
});

describe('stats', () => {
	it('counts the basics', () => {
		const s = textStats('Hello world. Hello again!\n\nNew para 👋🏽.');
		expect(s.words).toBe(6);
		expect(s.sentences).toBe(3);
		expect(s.lines).toBe(3);
		expect(s.paragraphs).toBe(2);
		expect(s.characters).toBe(38);
		expect(s.topWords[0]).toEqual(['hello', 2]);
	});
	it('handles empty text', () => {
		const s = textStats('');
		expect([s.words, s.lines, s.characters, s.sentences]).toEqual([0, 0, 0, 0]);
	});
});

describe('number bases', () => {
	it('parses with prefixes and grouping', () => {
		expect(parseInteger('0xFF_FF', 16)).toBe(65535n);
		expect(parseInteger('0b1010 1010', 2)).toBe(170n);
		expect(parseInteger('-777', 8)).toBe(-511n);
		expect(parseInteger('1,000,000', 10)).toBe(1000000n);
		expect(parseInteger('zz', 36)).toBe(1295n);
	});
	it('handles numbers beyond 2^53', () => {
		const big = parseInteger('18446744073709551615', 10);
		expect(big.toString(16)).toBe('ffffffffffffffff');
		expect(bitLength(big)).toBe(64);
	});
	it('explains bad digits', () => {
		expect(() => parseInteger('102', 2)).toThrow(/“2” at position 3/);
	});
	it('groups digits from the right', () => {
		expect(groupDigits('1010101', 4)).toBe('101 0101');
		expect(groupDigits('-1234567', 3, ',')).toBe('-1,234,567');
	});
});

describe('character codes', () => {
	it('code points in each format', () => {
		expect(textToCodes('Hi', 'dec')).toBe('72 105');
		expect(textToCodes('Hi', 'hex')).toBe('48 69');
		expect(textToCodes('A', 'bin')).toBe('01000001');
		expect(textToCodes('A', 'oct')).toBe('101');
		expect(textToCodes('é€', 'hex')).toBe('E9 20AC');
	});
	it('utf8 bytes', () => {
		expect(textToCodes('é', 'hex', 'utf8')).toBe('C3 A9');
	});
	it('decodes loosely formatted codes', () => {
		expect(codesToText('72, 105', 'dec')).toBe('Hi');
		expect(codesToText('U+0048 0x69 \\u0021', 'hex')).toBe('Hi!');
		expect(codesToText('&#72; &#105;', 'dec')).toBe('Hi');
		expect(codesToText('c3 a9', 'hex', 'utf8')).toBe('é');
		expect(() => codesToText('110000', 'hex')).toThrow(/out of range/);
	});
});

describe('binary text', () => {
	it('round-trips UTF-8', () => {
		expect(textToBinary('Hi')).toBe('01001000 01101001');
		expect(binaryToText('0100100001101001')).toBe('Hi');
		expect(binaryToText(textToBinary('héllo 👋'))).toBe('héllo 👋');
	});
	it('rejects partial bytes', () => {
		expect(() => binaryToText('0101')).toThrow(/multiples of 8/);
		expect(() => binaryToText('0102')).toThrow(/0 and 1/);
	});
});

describe('endianness', () => {
	it('integers in both orders', () => {
		expect(bytesToHex(numberToBytes('305419896', 'uint32', 'big'))).toBe('12345678');
		expect(bytesToHex(numberToBytes('0x12345678', 'uint32', 'little'))).toBe('78563412');
		expect(bytesToHex(numberToBytes('-2', 'int16', 'big'))).toBe('fffe');
		expect(bytesToHex(numberToBytes('18446744073709551615', 'uint64', 'little'))).toBe('ffffffffffffffff');
	});
	it('floats', () => {
		expect(bytesToHex(numberToBytes('1', 'float32', 'big'))).toBe('3f800000');
		expect(bytesToHex(numberToBytes('1', 'float64', 'little'))).toBe('000000000000f03f');
	});
	it('reads bytes back', () => {
		expect(bytesToNumber(hexToBytes('78563412'), 'uint32', 'little')).toBe('305419896');
		expect(bytesToNumber(hexToBytes('fffe'), 'int16', 'big')).toBe('-2');
		expect(bytesToNumber(hexToBytes('fffe'), 'uint16', 'big')).toBe('65534');
		expect(bytesToNumber(hexToBytes('0000803f'), 'float32', 'little')).toBe('1');
	});
	it('checks ranges and sizes', () => {
		expect(() => numberToBytes('256', 'uint8', 'big')).toThrow(/doesn't fit/);
		expect(() => numberToBytes('-1', 'uint16', 'big')).toThrow(/doesn't fit/);
		expect(() => bytesToNumber(hexToBytes('ff'), 'int16', 'big')).toThrow(/needs 2 bytes/);
	});
});
