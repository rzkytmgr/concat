

export function detectDelimiter(text: string): string {
	const first = text.split(/\r?\n/, 1)[0] ?? '';
	let best = ',';
	let bestCount = 0;
	for (const d of ['\t', ',', ';', '|']) {
		const n = first.split(d).length - 1;
		if (n > bestCount) {
			best = d;
			bestCount = n;
		}
	}
	return best;
}

export function parseDelimited(text: string, delimiter = detectDelimiter(text)): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let quoted = false;
	let i = 0;
	while (i < text.length) {
		const c = text[i];
		if (quoted) {
			if (c === '"' && text[i + 1] === '"') {
				field += '"';
				i += 2;
				continue;
			}
			if (c === '"') quoted = false;
			else field += c;
			i++;
			continue;
		}
		if (c === '"' && field === '') quoted = true;
		else if (c === delimiter) {
			row.push(field);
			field = '';
		} else if (c === '\n' || c === '\r') {
			if (c === '\r' && text[i + 1] === '\n') i++;
			row.push(field);
			rows.push(row);
			row = [];
			field = '';
		} else field += c;
		i++;
	}
	if (field !== '' || row.length) {
		row.push(field);
		rows.push(row);
	}
	return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export type Align = 'none' | 'left' | 'center' | 'right';

const isMarkdownTable = (text: string) => /^\s*\|.*\|\s*$/m.test(text) && /^\s*\|?\s*:?-+:?\s*\|/m.test(text);

function splitMarkdownRow(line: string): string[] {
	const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
	const cells: string[] = [];
	let cur = '';
	for (let i = 0; i < s.length; i++) {
		if (s[i] === '\\' && s[i + 1] === '|') {
			cur += '|';
			i++;
		} else if (s[i] === '|') {
			cells.push(cur.trim());
			cur = '';
		} else cur += s[i];
	}
	cells.push(cur.trim());
	return cells;
}

export interface ParsedTable {
	rows: string[][];
	align?: Align[];
	source: 'markdown' | 'tsv' | 'csv' | 'semicolon' | 'pipe';
}

export function parseTable(text: string): ParsedTable {
	if (isMarkdownTable(text)) {
		const lines = text.split(/\r?\n/).filter((l) => l.trim());
		const sepIndex = lines.findIndex((l) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l));
		const align = sepIndex >= 0 ? splitMarkdownRow(lines[sepIndex]).map(alignOf) : undefined;
		const rows = lines.filter((_, i) => i !== sepIndex).map(splitMarkdownRow);
		return { rows, align, source: 'markdown' };
	}
	const d = detectDelimiter(text);
	const source = d === '\t' ? 'tsv' : d === ';' ? 'semicolon' : d === '|' ? 'pipe' : 'csv';
	return { rows: parseDelimited(text, d), source };
}

function alignOf(sep: string): Align {
	const l = sep.startsWith(':');
	const r = sep.endsWith(':');
	return l && r ? 'center' : r ? 'right' : l ? 'left' : 'none';
}

export interface MarkdownTableOptions {
	align?: Align[];
	pretty?: boolean;
	header?: boolean;
}

const width = (s: string) => [...s].length;
const escapeCell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');

export function toMarkdownTable(rows: string[][], { align = [], pretty = true, header = true }: MarkdownTableOptions = {}): string {
	if (rows.length === 0) return '';
	const cols = Math.max(...rows.map((r) => r.length));
	const body = rows.map((r) => Array.from({ length: cols }, (_, i) => escapeCell((r[i] ?? '').trim())));
	if (!header) body.unshift(Array.from({ length: cols }, (_, i) => `Column ${i + 1}`));

	const a = Array.from({ length: cols }, (_, i) => align[i] ?? 'none');
	const w = Array.from({ length: cols }, (_, i) => (pretty ? Math.max(3, ...body.map((r) => width(r[i]))) : 3));

	const pad = (s: string, i: number) => {
		if (!pretty) return s;
		const gap = w[i] - width(s);
		if (a[i] === 'right') return ' '.repeat(gap) + s;
		if (a[i] === 'center') return ' '.repeat(Math.floor(gap / 2)) + s + ' '.repeat(Math.ceil(gap / 2));
		return s + ' '.repeat(gap);
	};
	const line = (cells: string[]) => `| ${cells.map(pad).join(' | ')} |`;
	const sep = a.map((al, i) => {
		const dashes = '-'.repeat(Math.max(1, w[i] - (al === 'center' ? 2 : al === 'none' ? 0 : 1)));
		return al === 'center' ? `:${dashes}:` : al === 'left' ? `:${dashes}` : al === 'right' ? `${dashes}:` : dashes;
	});
	return [line(body[0]), `| ${sep.join(' | ')} |`, ...body.slice(1).map(line)].join('\n');
}

export function guessAlign(rows: string[][]): Align[] {
	const cols = Math.max(0, ...rows.map((r) => r.length));
	return Array.from({ length: cols }, (_, i) => {
		const cells = rows.slice(1).map((r) => (r[i] ?? '').trim()).filter(Boolean);
		return cells.length > 0 && cells.every((c) => /^[-+]?[$€£¥]?\d[\d,.]*%?$/.test(c)) ? 'right' : 'none';
	});
}

// Offset of the first character that breaks strict JSON, or undefined when the text parses.
// JSON.parse only sometimes says where it failed (V8 leaves the position out for some
// errors, such as a trailing comma), so this small scanner finds the spot itself.
export function locateJsonError(text: string): number | undefined {
	let i = 0;
	class Stop extends Error {}
	const fail = (): never => {
		throw new Stop();
	};
	const ws = () => {
		while (i < text.length && ' \t\n\r'.includes(text[i])) i++;
	};
	const lit = (word: string) => {
		for (const ch of word) {
			if (text[i] !== ch) fail();
			i++;
		}
	};
	const str = () => {
		i++; // opening quote
		while (i < text.length) {
			const ch = text[i];
			if (ch === '"') {
				i++;
				return;
			}
			if (ch < ' ') fail();
			if (ch === '\\') {
				i++;
				const esc = text[i];
				if (esc === 'u') {
					for (let k = 1; k <= 4; k++) if (!/[0-9a-fA-F]/.test(text[i + k] ?? '')) ((i += k), fail());
					i += 5;
				} else if ('"\\/bfnrt'.includes(esc ?? 'x')) i++;
				else fail();
			} else i++;
		}
		fail();
	};
	const num = () => {
		const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
		if (!m) fail();
		i += m![0].length;
	};
	const value = (): void => {
		ws();
		const ch = text[i];
		if (ch === '{') {
			i++;
			ws();
			if (text[i] === '}') return void i++;
			for (;;) {
				ws();
				if (text[i] !== '"') fail();
				str();
				ws();
				if (text[i] !== ':') fail();
				i++;
				value();
				ws();
				if (text[i] === ',') i++;
				else if (text[i] === '}') return void i++;
				else fail();
			}
		}
		if (ch === '[') {
			i++;
			ws();
			if (text[i] === ']') return void i++;
			for (;;) {
				value();
				ws();
				if (text[i] === ',') i++;
				else if (text[i] === ']') return void i++;
				else fail();
			}
		}
		if (ch === '"') return str();
		if (ch === 't') return lit('true');
		if (ch === 'f') return lit('false');
		if (ch === 'n') return lit('null');
		return num();
	};
	try {
		value();
		ws();
		return i < text.length ? i : undefined;
	} catch (e) {
		if (e instanceof Stop) return Math.min(i, text.length);
		throw e;
	}
}

export function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch (e) {
		const msg = (e as Error).message;
		const m = /position (\d+)/.exec(msg);
		const pos = m ? Number(m[1]) : locateJsonError(text);
		if (pos === undefined) throw new Error(msg.replace(/^JSON\.parse: /, ''));
		const before = text.slice(0, pos);
		const line = before.split('\n').length;
		const col = pos - before.lastIndexOf('\n');
		const reason = msg
			.replace(/^JSON\.parse: /, '')
			.replace(/\s*(in JSON )?at position \d+.*$/, '')
			.replace(/ \(line \d+ column \d+\)$/, '')
			// V8 quotes a slice of the input after the reason; the line and column say it better.
			.replace(/, (\.\.\.)?"[\s\S]* is not valid JSON$/, '')
			.replace(/ of the JSON data$/, '');
		throw new Error(`${reason} at line ${line}, column ${col}.`);
	}
}

function sortKeys(v: unknown): unknown {
	if (Array.isArray(v)) return v.map(sortKeys);
	if (v && typeof v === 'object') {
		return Object.fromEntries(
			Object.keys(v)
				.sort()
				.map((k) => [k, sortKeys((v as Record<string, unknown>)[k])])
		);
	}
	return v;
}

export interface JsonFormatOptions {
	indent: number | '\t' | 0;
	sortKeys?: boolean;
}

export function formatJson(text: string, { indent, sortKeys: sort = false }: JsonFormatOptions): string {
	const value = parseJson(text);
	return JSON.stringify(sort ? sortKeys(value) : value, null, indent === 0 ? undefined : indent);
}

export type JsonSchema = Record<string, unknown>;

export interface SchemaOptions {
	required?: boolean;
	strict?: boolean;
	formats?: boolean;
	title?: string;
}

const FORMATS: [string, RegExp][] = [
	['date-time', /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/],
	['date', /^\d{4}-\d{2}-\d{2}$/],
	['time', /^\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/],
	['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
	['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
	['uri', /^[a-z][a-z0-9+.-]*:\/\/\S+$/i],
	['ipv4', /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/]
];

function typeOf(v: unknown): string {
	if (v === null) return 'null';
	if (Array.isArray(v)) return 'array';
	if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
	return typeof v;
}

function schemaFor(v: unknown, o: SchemaOptions): JsonSchema {
	const t = typeOf(v);
	if (t === 'object') {
		const obj = v as Record<string, unknown>;
		return objectSchema([obj], o);
	}
	if (t === 'array') {
		const arr = v as unknown[];
		return arr.length ? { type: 'array', items: mergeSamples(arr, o) } : { type: 'array' };
	}
	if (t === 'string' && o.formats) {
		const f = FORMATS.find(([, re]) => re.test(v as string));
		if (f) return { type: 'string', format: f[0] };
	}
	return { type: t };
}

function objectSchema(objs: Record<string, unknown>[], o: SchemaOptions): JsonSchema {
	const keys = [...new Set(objs.flatMap(Object.keys))];
	const properties = Object.fromEntries(
		keys.map((k) => [k, mergeSamples(objs.filter((x) => k in x).map((x) => x[k]), o)])
	);
	const s: JsonSchema = { type: 'object', properties };
	if (o.required) {
		const req = keys.filter((k) => objs.every((x) => k in x));
		if (req.length) s.required = req;
	}
	if (o.strict) s.additionalProperties = false;
	return s;
}

function mergeSamples(values: unknown[], o: SchemaOptions): JsonSchema {
	const byType = new Map<string, unknown[]>();
	for (const v of values) {
		const t = typeOf(v);
		byType.set(t, [...(byType.get(t) ?? []), v]);
	}
	if (byType.has('integer') && byType.has('number')) {
		byType.set('number', [...byType.get('number')!, ...byType.get('integer')!]);
		byType.delete('integer');
	}
	const parts: JsonSchema[] = [...byType].map(([t, vs]) => {
		if (t === 'object') return objectSchema(vs as Record<string, unknown>[], o);
		if (t === 'array') {
			const items = (vs as unknown[][]).flat();
			return items.length ? { type: 'array', items: mergeSamples(items, o) } : { type: 'array' };
		}
		if (t === 'string') {
			const schemas = vs.map((v) => schemaFor(v, o));
			const f = schemas[0].format;
			return f && schemas.every((s) => s.format === f) ? { type: 'string', format: f } : { type: 'string' };
		}
		return { type: t };
	});
	if (parts.length === 1) return parts[0];
	if (parts.every((p) => Object.keys(p).length === 1)) return { type: parts.map((p) => p.type) };
	return { anyOf: parts };
}

export function inferSchema(value: unknown, o: SchemaOptions = {}): JsonSchema {
	const body = Array.isArray(value) && value.length && value.every((v) => typeOf(v) === 'object')
		? { type: 'array', items: mergeSamples(value, o) }
		: schemaFor(value, o);
	return {
		$schema: 'https://json-schema.org/draft/2020-12/schema',
		...(o.title ? { title: o.title } : {}),
		...body
	};
}
