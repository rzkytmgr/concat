
const A = 65;
const a = 97;

function mapLetters(text: string, fn: (index: number, pos: number) => number): string {
	let pos = 0;
	return text.replace(/[A-Za-z]/g, (c) => {
		const base = c <= 'Z' ? A : a;
		const out = String.fromCharCode(base + (((fn(c.charCodeAt(0) - base, pos++) % 26) + 26) % 26));
		return out;
	});
}

export function caesar(text: string, shift: number): string {
	return mapLetters(text, (i) => i + shift);
}

export function rot47(text: string): string {
	return text.replace(/[!-~]/g, (c) => String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94)));
}

export function atbash(text: string): string {
	return mapLetters(text, (i) => 25 - i);
}

export function vigenere(text: string, key: string, decrypt = false): string {
	const shifts = [...key.toLowerCase().replace(/[^a-z]/g, '')].map((c) => c.charCodeAt(0) - a);
	if (shifts.length === 0) throw new Error('The key needs at least one letter A–Z.');
	return mapLetters(text, (i, pos) => i + (decrypt ? -1 : 1) * shifts[pos % shifts.length]);
}

function railPattern(length: number, rails: number): number[] {
	const cycle = 2 * (rails - 1);
	return Array.from({ length }, (_, i) => {
		const p = i % cycle;
		return p < rails ? p : cycle - p;
	});
}

export function railFence(text: string, rails: number, decrypt = false): string {
	if (!Number.isInteger(rails) || rails < 2) throw new Error('Use at least 2 rails.');
	const chars = [...text];
	if (rails >= chars.length) return text;
	const rows = railPattern(chars.length, rails);
	const order = chars.map((_, i) => i).sort((x, y) => rows[x] - rows[y] || x - y);
	const out = new Array<string>(chars.length);
	order.forEach((src, k) => {
		if (decrypt) out[src] = chars[k];
		else out[k] = chars[src];
	});
	return out.join('');
}

export function xorBytes(data: Uint8Array, key: Uint8Array): Uint8Array<ArrayBuffer> {
	if (key.length === 0) throw new Error('The key needs at least one byte.');
	const out = new Uint8Array(data.length);
	for (let i = 0; i < data.length; i++) out[i] = data[i] ^ key[i % key.length];
	return out;
}

const morseTable: Record<string, string> = {
	A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
	K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
	U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
	'0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
	'5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
	'.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.',
	')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-',
	_: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.'
};
const fromMorse = Object.fromEntries(Object.entries(morseTable).map(([k, v]) => [v, k]));

export function toMorse(text: string): string {
	const unsupported = new Set<string>();
	const words = text
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.map((w) =>
			[...w]
				.map((c) => {
					const m = morseTable[c.toUpperCase()];
					if (!m) unsupported.add(c);
					return m;
				})
				.join(' ')
		);
	if (unsupported.size) {
		throw new Error(`No Morse code for: ${[...unsupported].map((c) => `“${c}”`).join(' ')}. Letters, digits and common punctuation only.`);
	}
	return words.join(' / ');
}

export function fromMorseCode(input: string): string {
	const norm = input
		.replace(/[·•∙]/g, '.')
		.replace(/[−–—_]/g, '-')
		.trim();
	if (!norm) return '';
	if (/[^.\-\s/|]/.test(norm)) throw new Error('Morse can only contain dots, dashes, spaces and / between words.');
	return norm
		.split(/\s*[/|]\s*|\s{3,}/)
		.map((word, wi) =>
			word
				.trim()
				.split(/\s+/)
				.filter(Boolean)
				.map((code, ci) => {
					const c = fromMorse[code];
					if (!c) throw new Error(`“${code}” (word ${wi + 1}, letter ${ci + 1}) isn't a Morse character.`);
					return c;
				})
				.join('')
		)
		.join(' ');
}
