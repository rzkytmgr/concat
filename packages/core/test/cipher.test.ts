import { describe, expect, it } from 'vitest';
import { atbash, bytesToHex, caesar, fromMorseCode, hexToBytes, railFence, rot47, toMorse, utf8Encode, vigenere, xorBytes } from '../src/index';

describe('caesar and rot', () => {
	it('shifts letters and keeps everything else', () => {
		expect(caesar('Hello, World! é', 3)).toBe('Khoor, Zruog! é');
		expect(caesar('Khoor, Zruog!', -3)).toBe('Hello, World!');
		expect(caesar('xyz', 3)).toBe('abc');
		expect(caesar('abc', 29)).toBe('def');
	});
	it('ROT13 is its own inverse', () => {
		expect(caesar('Hello', 13)).toBe('Uryyb');
		expect(caesar('Uryyb', 13)).toBe('Hello');
	});
	it('ROT47', () => {
		expect(rot47('Hello')).toBe('w6==@');
		expect(rot47(rot47('The Quick Brown Fox 123!'))).toBe('The Quick Brown Fox 123!');
	});
});

describe('atbash', () => {
	it('mirrors the alphabet', () => {
		expect(atbash('Hello')).toBe('Svool');
		expect(atbash(atbash('Round trip?'))).toBe('Round trip?');
	});
});

describe('vigenere', () => {
	it('matches the textbook example', () => {
		expect(vigenere('ATTACKATDAWN', 'LEMON')).toBe('LXFOPVEFRNHR');
	});
	it('skips non-letters without using up the key', () => {
		expect(vigenere('Attack at dawn!', 'lemon')).toBe('Lxfopv ef rnhr!');
		expect(vigenere('Lxfopv ef rnhr!', 'LEMON', true)).toBe('Attack at dawn!');
	});
	it('needs a letter in the key', () => {
		expect(() => vigenere('x', '123')).toThrow(/letter/);
	});
});

describe('rail fence', () => {
	it('matches the classic example', () => {
		expect(railFence('WEAREDISCOVEREDFLEEATONCE', 3)).toBe('WECRLTEERDSOEEFEAOCAIVDEN');
		expect(railFence('WECRLTEERDSOEEFEAOCAIVDEN', 3, true)).toBe('WEAREDISCOVEREDFLEEATONCE');
	});
	it('round-trips with spaces and other rail counts', () => {
		const t = 'meet me at the old bridge 👋';
		for (const r of [2, 4, 5, 9]) expect(railFence(railFence(t, r), r, true)).toBe(t);
	});
	it('rejects fewer than 2 rails', () => {
		expect(() => railFence('abc', 1)).toThrow();
	});
});

describe('xor', () => {
	it('xors with a repeating key and undoes itself', () => {
		expect(bytesToHex(xorBytes(hexToBytes('00ff0f'), hexToBytes('0f')))).toBe('0ff000');
		const data = utf8Encode('secret message');
		const key = utf8Encode('key');
		expect(xorBytes(xorBytes(data, key), key)).toEqual(data);
	});
	it('needs a key', () => {
		expect(() => xorBytes(new Uint8Array(2), new Uint8Array())).toThrow();
	});
});

describe('morse', () => {
	it('encodes letters, digits and words', () => {
		expect(toMorse('SOS')).toBe('... --- ...');
		expect(toMorse('Hello world')).toBe('.... . .-.. .-.. --- / .-- --- .-. .-.. -..');
		expect(toMorse('73!')).toBe('--... ...-- -.-.--');
	});
	it('decodes with different word separators and look-alike symbols', () => {
		expect(fromMorseCode('.... . .-.. .-.. --- / .-- --- .-. .-.. -..')).toBe('HELLO WORLD');
		expect(fromMorseCode('··· −−− ···')).toBe('SOS');
		expect(fromMorseCode('.... ..   .- .-..')).toBe('HI AL');
	});
	it('reports what it cannot handle', () => {
		expect(() => toMorse('naïve')).toThrow(/“ï”/);
		expect(() => fromMorseCode('........')).toThrow(/isn't a Morse/);
		expect(() => fromMorseCode('abc')).toThrow(/dots, dashes/);
	});
});
