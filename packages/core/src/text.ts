import { randomInt } from './generate';

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const wordSeg = new Intl.Segmenter(undefined, { granularity: 'word' });
const sentenceSeg = new Intl.Segmenter(undefined, { granularity: 'sentence' });

export function splitGraphemes(text: string): string[] {
	return Array.from(graphemes.segment(text), (s) => s.segment);
}

export function splitWords(text: string): string[] {
	return text
		.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
		.replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

export const caseStyles = [
	'lower',
	'upper',
	'title',
	'sentence',
	'camel',
	'pascal',
	'snake',
	'constant',
	'kebab',
	'dot',
	'path'
] as const;
export type CaseStyle = (typeof caseStyles)[number];

export function convertCase(text: string, style: CaseStyle): string {
	switch (style) {
		case 'lower':
			return text.toLowerCase();
		case 'upper':
			return text.toUpperCase();
		case 'title':
			return text.toLowerCase().replace(/(^|[\s\-_/(["“‘])(\p{L})/gu, (_, p, c) => p + c.toUpperCase());
		case 'sentence':
			return text.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, p, c) => p + c.toUpperCase());
	}
	const words = splitWords(text);
	switch (style) {
		case 'camel':
			return words.map((w, i) => (i === 0 ? w.toLowerCase() : cap(w))).join('');
		case 'pascal':
			return words.map(cap).join('');
		case 'snake':
			return words.map((w) => w.toLowerCase()).join('_');
		case 'constant':
			return words.map((w) => w.toUpperCase()).join('_');
		case 'kebab':
			return words.map((w) => w.toLowerCase()).join('-');
		case 'dot':
			return words.map((w) => w.toLowerCase()).join('.');
		case 'path':
			return words.map((w) => w.toLowerCase()).join('/');
	}
}

const translit: Record<string, string> = {
	ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ł: 'l', Ł: 'L', þ: 'th', Þ: 'TH', ð: 'd', ı: 'i'
};

export interface SlugOptions {
	separator?: string;
	lowercase?: boolean;
	asciiOnly?: boolean;
	maxLength?: number;
}

export function slugify(text: string, { separator = '-', lowercase = true, asciiOnly = true, maxLength = 0 }: SlugOptions = {}): string {
	let s = text
		.replace(/[ßæÆœŒøØđĐłŁþÞðı]/g, (c) => translit[c])
		.normalize('NFKD')
		.replace(/\p{M}+/gu, '')
		.replace(/&/g, ' and ');
	if (asciiOnly) s = s.replace(/[^\x00-\x7f]/g, ' ');
	if (lowercase) s = s.toLowerCase();
	s = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(separator);
	if (maxLength > 0 && s.length > maxLength) {
		const cut = s.slice(0, maxLength);
		const at = separator ? cut.lastIndexOf(separator) : -1;
		s = at > 0 ? cut.slice(0, at) : cut;
	}
	return s;
}

export type ReverseMode = 'characters' | 'words' | 'lines';

export function reverseText(text: string, mode: ReverseMode): string {
	if (mode === 'lines') return text.split('\n').reverse().join('\n');
	if (mode === 'words') {
		return text
			.split('\n')
			.map((line) => {
				const parts = line.split(/(\s+)/);
				const words = parts.filter((_, i) => i % 2 === 0).reverse();
				return parts.map((p, i) => (i % 2 === 0 ? words[i / 2] : p)).join('');
			})
			.join('\n');
	}
	return splitGraphemes(text).reverse().join('');
}

export type LineOrder = 'keep' | 'az' | 'za' | 'natural' | 'length' | 'reverse' | 'shuffle';

export interface LineOptions {
	order?: LineOrder;
	ignoreCase?: boolean;
	unique?: boolean;
	trim?: boolean;
	removeEmpty?: boolean;
}

export function processLines(text: string, { order = 'keep', ignoreCase = false, unique = false, trim = false, removeEmpty = false }: LineOptions = {}): string {
	let lines = text.split(/\r?\n/);
	if (trim) lines = lines.map((l) => l.trim());
	if (removeEmpty) lines = lines.filter((l) => l.trim() !== '');
	if (unique) {
		const seen = new Set<string>();
		lines = lines.filter((l) => {
			const k = ignoreCase ? l.toLowerCase() : l;
			if (seen.has(k)) return false;
			seen.add(k);
			return true;
		});
	}
	const collator = new Intl.Collator(undefined, {
		sensitivity: ignoreCase ? 'base' : 'variant',
		numeric: order === 'natural'
	});
	switch (order) {
		case 'az':
		case 'natural':
			lines.sort(collator.compare);
			break;
		case 'za':
			lines.sort((a, b) => collator.compare(b, a));
			break;
		case 'length':
			lines.sort((a, b) => [...a].length - [...b].length || collator.compare(a, b));
			break;
		case 'reverse':
			lines.reverse();
			break;
		case 'shuffle':
			for (let i = lines.length - 1; i > 0; i--) {
				const j = randomInt(i + 1);
				[lines[i], lines[j]] = [lines[j], lines[i]];
			}
			break;
	}
	return lines.join('\n');
}

export interface WhitespaceOptions {
	trimLines?: boolean;
	collapseSpaces?: boolean;
	removeEmptyLines?: boolean;
	squeezeEmptyLines?: boolean;
	tabsToSpaces?: number;
	joinLines?: boolean;
	removeAll?: boolean;
}

export function cleanWhitespace(text: string, o: WhitespaceOptions): string {
	let s = text.replace(/\r\n?/g, '\n');
	if (o.removeAll) return s.replace(/\s+/g, '');
	if (o.tabsToSpaces) s = s.replace(/\t/g, ' '.repeat(o.tabsToSpaces));
	if (o.collapseSpaces) s = s.replace(/[^\S\n]{2,}/g, ' ').replace(/[^\S\n\t]/g, ' ');
	let lines = s.split('\n');
	if (o.trimLines) lines = lines.map((l) => l.trim());
	if (o.removeEmptyLines) lines = lines.filter((l) => l.trim() !== '');
	else if (o.squeezeEmptyLines) lines = lines.filter((l, i) => l.trim() !== '' || i === 0 || lines[i - 1].trim() !== '');
	return o.joinLines ? lines.map((l) => l.trim()).filter(Boolean).join(' ') : lines.join('\n');
}

export const REPEAT_MAX_OUTPUT = 5_000_000;

export function repeatText(text: string, count: number, separator = ''): string {
	if (!Number.isInteger(count) || count < 0) throw new Error('Count must be a whole number, 0 or more.');
	const size = text.length * count + separator.length * Math.max(0, count - 1);
	if (size > REPEAT_MAX_OUTPUT) {
		throw new Error(`That would be ${size.toLocaleString('en')} characters. The limit is ${REPEAT_MAX_OUTPUT.toLocaleString('en')}.`);
	}
	return Array(count).fill(text).join(separator);
}

export interface TextStats {
	characters: number;
	charactersNoSpaces: number;
	words: number;
	sentences: number;
	lines: number;
	paragraphs: number;
	bytes: number;
	readingMinutes: number;
	speakingMinutes: number;
	topWords: [string, number][];
}

export function textStats(text: string, topN = 10): TextStats {
	const chars = splitGraphemes(text);
	const counts = new Map<string, number>();
	let words = 0;
	for (const s of wordSeg.segment(text)) {
		if (!s.isWordLike) continue;
		words++;
		const w = s.segment.toLowerCase();
		counts.set(w, (counts.get(w) ?? 0) + 1);
	}
	const sentences = Array.from(sentenceSeg.segment(text)).filter((s) => /[\p{L}\p{N}]/u.test(s.segment)).length;
	return {
		characters: chars.length,
		charactersNoSpaces: chars.filter((c) => !/^\s+$/.test(c)).length,
		words,
		sentences,
		lines: text === '' ? 0 : text.split(/\r?\n/).length,
		paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim() !== '').length,
		bytes: new TextEncoder().encode(text).length,
		readingMinutes: words / 230,
		speakingMinutes: words / 130,
		topWords: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, topN)
	};
}
