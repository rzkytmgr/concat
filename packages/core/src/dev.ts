import { diffArrays, diffChars, diffWordsWithSpace, createTwoFilesPatch, type ChangeObject } from 'diff';
import YAML from 'yaml';
import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser';
import { parseDelimited, detectDelimiter, parseJson } from './data';
import { utf8Decode } from './encoding';

export type DiffMode = 'line' | 'word' | 'char';

export interface DiffOptions {
	mode?: DiffMode;
	ignoreCase?: boolean;
	ignoreWhitespace?: boolean;
}

export interface DiffPart {
	kind: 'same' | 'add' | 'del';
	text: string;
}

export interface DiffRow {
	kind: 'same' | 'change' | 'add' | 'del';
	left?: { no: number; text: string; parts?: DiffPart[] };
	right?: { no: number; text: string; parts?: DiffPart[] };
}

export interface DiffResult {
	parts: DiffPart[];
	rows: DiffRow[];
	added: number;
	removed: number;
	identical: boolean;
}

const toParts = (changes: ChangeObject<string>[]): DiffPart[] =>
	changes.map((c) => ({ kind: c.added ? 'add' : c.removed ? 'del' : 'same', text: c.value }));

const normalizeWs = (s: string) => s.replace(/[ \t]+/g, ' ').trim();

export function diffText(a: string, b: string, { mode = 'line', ignoreCase = false, ignoreWhitespace = false }: DiffOptions = {}): DiffResult {
	if (mode !== 'line') {
		const changes = mode === 'word' ? diffWordsWithSpace(a, b, { ignoreCase }) : diffChars(a, b, { ignoreCase });
		const parts = toParts(changes);
		const count = (k: DiffPart['kind']) => parts.filter((p) => p.kind === k).reduce((n, p) => n + p.text.length, 0);
		return { parts, rows: [], added: count('add'), removed: count('del'), identical: parts.every((p) => p.kind === 'same') };
	}

	const toLines = (t: string) => {
		const n = t.replace(/\r\n/g, '\n');
		if (!n) return [];
		const lines = n.split('\n');
		if (lines[lines.length - 1] === '') lines.pop();
		return lines;
	};
	const leftLines = toLines(a);
	const rightLines = toLines(b);
	const key = (l: string) => {
		let x = ignoreWhitespace ? normalizeWs(l) : l;
		if (ignoreCase) x = x.toLowerCase();
		return x;
	};
	const changes = diffArrays(leftLines, rightLines, { comparator: (l: string, r: string) => key(l) === key(r) });
	const parts: DiffPart[] = changes.map((c) => ({ kind: c.added ? 'add' : c.removed ? 'del' : 'same', text: c.value.map((l) => l + '\n').join('') }));
	const rows: DiffRow[] = [];
	let ln = 1;
	let rn = 1;
	let added = 0;
	let removed = 0;

	for (let i = 0; i < changes.length; i++) {
		const c = changes[i];
		const lines = c.value;
		if (!c.added && !c.removed) {
			for (const text of lines) {
				rows.push({ kind: 'same', left: { no: ln, text: leftLines[ln - 1] ?? text }, right: { no: rn, text } });
				ln++;
				rn++;
			}
			continue;
		}
		if (c.removed && changes[i + 1]?.added) {
			const next = changes[i + 1].value;
			removed += lines.length;
			added += next.length;
			const n = Math.max(lines.length, next.length);
			for (let k = 0; k < n; k++) {
				const l = lines[k];
				const r = next[k];
				if (l !== undefined && r !== undefined) {
					const inner = toParts(diffWordsWithSpace(l, r, { ignoreCase }));
					rows.push({
						kind: 'change',
						left: { no: ln++, text: l, parts: inner.filter((p) => p.kind !== 'add') },
						right: { no: rn++, text: r, parts: inner.filter((p) => p.kind !== 'del') }
					});
				} else if (l !== undefined) {
					rows.push({ kind: 'del', left: { no: ln++, text: l } });
				} else {
					rows.push({ kind: 'add', right: { no: rn++, text: r } });
				}
			}
			i++;
			continue;
		}
		for (const text of lines) {
			if (c.removed) {
				rows.push({ kind: 'del', left: { no: ln++, text } });
				removed++;
			} else {
				rows.push({ kind: 'add', right: { no: rn++, text } });
				added++;
			}
		}
	}
	return { parts, rows, added, removed, identical: added === 0 && removed === 0 };
}

export function unifiedDiff(a: string, b: string, nameA = 'original', nameB = 'changed', context = 3): string {
	return createTwoFilesPatch(nameA, nameB, a.replace(/\r\n/g, '\n'), b.replace(/\r\n/g, '\n'), undefined, undefined, { context })
		.replace(/^=+\n/m, '')
		.replace(/^Index: .*\n/m, '');
}

export interface RegexMatch {
	index: number;
	end: number;
	text: string;
	groups: (string | undefined)[];
	named: Record<string, string | undefined> | null;
}

export interface RegexResult {
	matches: RegexMatch[];
	truncated: boolean;
	groupNames: string[];
}

export function compileRegex(pattern: string, flags: string): RegExp {
	try {
		return new RegExp(pattern, flags);
	} catch (e) {
		throw new Error((e as Error).message.replace(/^Invalid regular expression: /, '').replace(/^\/.*\/[a-z]*: /, ''));
	}
}

export function runRegex(pattern: string, flags: string, text: string, limit = 1000): RegexResult {
	const re = compileRegex(pattern, flags);
	const groupNames = [...pattern.matchAll(/\(\?<([A-Za-z_$][\w$]*)>/g)].map((m) => m[1]);
	const matches: RegexMatch[] = [];
	const push = (m: RegExpExecArray | RegExpMatchArray) => {
		const index = m.index ?? 0;
		matches.push({ index, end: index + m[0].length, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : null });
	};
	if (!re.global && !re.sticky) {
		const m = re.exec(text);
		if (m) push(m);
		return { matches, truncated: false, groupNames };
	}
	const g = re.global ? re : new RegExp(re.source, re.flags + 'g');
	for (const m of text.matchAll(g)) {
		if (matches.length >= limit) return { matches, truncated: true, groupNames };
		push(m);
	}
	return { matches, truncated: false, groupNames };
}

export function regexReplace(pattern: string, flags: string, text: string, replacement: string): string {
	return text.replace(compileRegex(pattern, flags), replacement);
}

export interface JwtTime {
	claim: 'exp' | 'nbf' | 'iat' | 'auth_time';
	ms: number;
}

export interface DecodedJwt {
	kind: 'jws' | 'jwe';
	header: Record<string, unknown>;
	payload: unknown;
	payloadIsJson: boolean;
	signature: string;
	parts: string[];
	times: JwtTime[];
	status: 'valid' | 'expired' | 'not-yet' | 'no-exp';
	warnings: string[];
}

function b64urlToBytes(part: string, what: string): Uint8Array {
	if (!/^[A-Za-z0-9_-]*$/.test(part)) throw new Error(`The ${what} has characters that are not base64url.`);
	const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
	const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
	try {
		const bin = atob(padded);
		return Uint8Array.from(bin, (c) => c.charCodeAt(0));
	} catch {
		throw new Error(`The ${what} is not valid base64url.`);
	}
}

function jsonPart(part: string, what: string): unknown {
	const text = utf8Decode(b64urlToBytes(part, what));
	try {
		return JSON.parse(text);
	} catch {
		throw new Error(`The ${what} decodes, but it is not JSON.`);
	}
}

export function decodeJwt(input: string, now = Date.now()): DecodedJwt {
	const token = input.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
	if (!token) throw new Error('Paste a token.');
	const parts = token.split('.');
	if (parts.length !== 3 && parts.length !== 5) {
		throw new Error(`A JWT has three parts separated by dots; this has ${parts.length}.`);
	}
	const header = jsonPart(parts[0], 'header');
	if (!header || typeof header !== 'object' || Array.isArray(header)) throw new Error('The header is not a JSON object.');
	const h = header as Record<string, unknown>;
	const warnings: string[] = [];

	if (parts.length === 5) {
		warnings.push('This is an encrypted token (JWE). The payload can only be read with the key, so only the header is shown.');
		return { kind: 'jwe', header: h, payload: null, payloadIsJson: false, signature: '', parts, times: [], status: 'no-exp', warnings };
	}

	let payload: unknown;
	let payloadIsJson = true;
	const raw = utf8Decode(b64urlToBytes(parts[1], 'payload'));
	try {
		payload = JSON.parse(raw);
	} catch {
		payload = raw;
		payloadIsJson = false;
	}

	const times: JwtTime[] = [];
	let status: DecodedJwt['status'] = 'no-exp';
	if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
		const p = payload as Record<string, unknown>;
		for (const claim of ['iat', 'nbf', 'exp', 'auth_time'] as const) {
			const v = p[claim];
			if (typeof v === 'number' && Number.isFinite(v)) times.push({ claim, ms: v * 1000 });
			else if (v !== undefined) warnings.push(`"${claim}" should be a number of seconds, but it is ${JSON.stringify(v)}.`);
		}
		const exp = times.find((t) => t.claim === 'exp');
		const nbf = times.find((t) => t.claim === 'nbf');
		if (nbf && nbf.ms > now) status = 'not-yet';
		else if (exp) status = exp.ms <= now ? 'expired' : 'valid';
		if (!exp) warnings.push('There is no "exp" claim, so this token never expires on its own.');
	}
	if (String(h.alg).toLowerCase() === 'none') warnings.push('"alg" is "none": the token is unsigned and anyone could have written it.');
	if (!parts[2] && String(h.alg).toLowerCase() !== 'none') warnings.push('The signature part is empty.');

	return { kind: 'jws', header: h, payload, payloadIsJson, signature: parts[2], parts, times, status, warnings };
}

export type DataFormat = 'json' | 'yaml' | 'csv' | 'xml';

export function detectDataFormat(text: string): DataFormat {
	const t = text.trimStart();
	if (t.startsWith('<')) return 'xml';
	if (t.startsWith('{') || t.startsWith('[')) return 'json';
	const lines = t.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
	if (lines.length >= 2 && !/^\s*[\w"' -]+:\s/.test(lines[0])) {
		const sep = detectDelimiter(t);
		const counts = lines.map((l) => l.split(sep).length);
		if (counts[0] > 1 && counts.every((c) => c === counts[0])) return 'csv';
	}
	return 'yaml';
}

export interface ConvertOptions {
	indent?: number;
	csvDelimiter?: string;
	inferTypes?: boolean;
	xmlRoot?: string;
}

function inferScalar(s: string): unknown {
	if (s === '') return '';
	if (s === 'true') return true;
	if (s === 'false') return false;
	if (s === 'null') return null;
	if (/^-?(0|[1-9]\d{0,14})(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
	return s;
}

function parseCsvData(text: string, infer: boolean, delimiter?: string): Record<string, unknown>[] {
	const rows = parseDelimited(text, delimiter || detectDelimiter(text)).filter((r) => r.some((c) => c !== ''));
	if (!rows.length) return [];
	const head = rows[0].map((h, i) => h.trim() || `column${i + 1}`);
	return rows.slice(1).map((r) => {
		const o: Record<string, unknown> = {};
		head.forEach((h, i) => {
			const v = r[i] ?? '';
			setPath(o, h, infer ? inferScalar(v) : v);
		});
		return o;
	});
}

function setPath(o: Record<string, unknown>, key: string, value: unknown) {
	const path = key.split('.');
	if (path.some((p) => !p)) {
		o[key] = value;
		return;
	}
	let cur = o;
	for (let i = 0; i < path.length - 1; i++) {
		const next = cur[path[i]];
		if (next === undefined) cur = cur[path[i]] = {} as Record<string, unknown>;
		else if (next && typeof next === 'object' && !Array.isArray(next)) cur = next as Record<string, unknown>;
		else {
			o[key] = value;
			return;
		}
	}
	cur[path[path.length - 1]] = value;
}

function flatten(value: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		const entries = Object.entries(value as Record<string, unknown>);
		if (!entries.length && prefix) out[prefix] = '';
		for (const [k, v] of entries) flatten(v, prefix ? `${prefix}.${k}` : k, out);
	} else if (Array.isArray(value)) {
		out[prefix || 'value'] = value.every((v) => v === null || typeof v !== 'object') ? value.join('; ') : JSON.stringify(value);
	} else {
		out[prefix || 'value'] = value === null || value === undefined ? '' : String(value);
	}
	return out;
}

export function toCsv(rows: string[][], sep = ','): string {
	const quote = (c: string) => (c.includes(sep) || /["\r\n]/.test(c) || /^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
	return rows.map((r) => r.map(quote).join(sep)).join('\n');
}

function dataToCsv(value: unknown, sep: string): string {
	let list: unknown[];
	if (Array.isArray(value)) list = value;
	else if (value && typeof value === 'object') {
		const arrays = Object.values(value).filter(Array.isArray);
		list = arrays.length === 1 && Object.keys(value).length === 1 ? (arrays[0] as unknown[]) : [value];
	} else list = [value];
	if (list.length && list.every((r) => Array.isArray(r))) {
		return toCsv((list as unknown[][]).map((r) => r.map((c) => (c === null || c === undefined ? '' : typeof c === 'object' ? JSON.stringify(c) : String(c)))), sep);
	}
	const flat = list.map((r) => flatten(r));
	const head: string[] = [];
	for (const r of flat) for (const k of Object.keys(r)) if (!head.includes(k)) head.push(k);
	return toCsv([head, ...flat.map((r) => head.map((h) => r[h] ?? ''))], sep);
}

const xmlOpts = { ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' } as const;

function parseXml(text: string): unknown {
	const ok = XMLValidator.validate(text);
	if (ok !== true) throw new Error(`${ok.err.msg.replace(/\.$/, '')} at line ${ok.err.line}, column ${ok.err.col}.`);
	const parsed = new XMLParser({ ...xmlOpts, parseTagValue: true, parseAttributeValue: false, trimValues: true }).parse(text) as Record<string, unknown>;
	delete parsed['?xml'];
	return parsed;
}

const xmlName = (k: string) => {
	const n = k.replace(/[^\w.-]/g, '_');
	return /^[A-Za-z_]/.test(n) ? n : `_${n}`;
};

function xmlSafe(v: unknown): unknown {
	if (Array.isArray(v)) return v.map(xmlSafe);
	if (v && typeof v === 'object') {
		return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.startsWith('@') || k === '#text' ? k : xmlName(k), xmlSafe(x)]));
	}
	return v === null ? '' : v;
}

function dataToXml(value: unknown, root: string, indent: number): string {
	let doc: Record<string, unknown>;
	if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 1 && !Array.isArray(Object.values(value)[0])) {
		doc = value as Record<string, unknown>;
	} else if (Array.isArray(value)) {
		doc = { [root]: { item: value } };
	} else if (value && typeof value === 'object') {
		doc = { [root]: value };
	} else {
		doc = { [root]: value };
	}
	const body = new XMLBuilder({ ...xmlOpts, format: true, indentBy: ' '.repeat(indent || 2), suppressEmptyNode: true }).build(xmlSafe(doc)) as string;
	return `<?xml version="1.0" encoding="UTF-8"?>\n${body.trimEnd()}`;
}

export function parseData(text: string, format: DataFormat, o: ConvertOptions = {}): unknown {
	switch (format) {
		case 'json':
			return parseJson(text);
		case 'yaml': {
			const docs = YAML.parseAllDocuments(text, { prettyErrors: true });
			const list = Array.isArray(docs) ? docs : [docs];
			for (const d of list) if (d.errors.length) throw new Error(d.errors[0].message.split('\n')[0]);
			const values = list.map((d) => d.toJS({ maxAliasCount: 1000 }));
			return values.length === 1 ? values[0] : values;
		}
		case 'csv':
			return parseCsvData(text, o.inferTypes ?? true, o.csvDelimiter);
		case 'xml':
			return parseXml(text);
	}
}

export function stringifyData(value: unknown, format: DataFormat, o: ConvertOptions = {}): string {
	const indent = o.indent ?? 2;
	switch (format) {
		case 'json':
			return JSON.stringify(value, null, indent) ?? 'null';
		case 'yaml':
			return YAML.stringify(value, { indent, lineWidth: 0, version: '1.1' }).trimEnd();
		case 'csv':
			return dataToCsv(value, o.csvDelimiter || ',');
		case 'xml':
			return dataToXml(value, xmlName(o.xmlRoot || 'root'), indent);
	}
}

export function convertData(text: string, from: DataFormat, to: DataFormat, o: ConvertOptions = {}): string {
	return stringifyData(parseData(text, from, o), to, o);
}

export interface Subnet {
	version: 4 | 6;
	input: string;
	address: string;
	prefix: number;
	network: string;
	broadcast: string | null;
	first: string;
	last: string;
	netmask: string;
	wildcard: string;
	total: bigint;
	usable: bigint;
	kind: string;
	addressBits: string;
	maskBits: string;
	reverse: string;
	expanded: string;
}

function parseV4(s: string): bigint | null {
	const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
	if (!m) return null;
	const o = m.slice(1).map(Number);
	if (o.some((x) => x > 255)) return null;
	return BigInt(((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3]);
}

function formatV4(n: bigint): string {
	return [24n, 16n, 8n, 0n].map((s) => String((n >> s) & 255n)).join('.');
}

function parseV6(s: string): bigint | null {
	let str = s.toLowerCase();
	if (str.includes('%')) return null;
	const v4 = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(str);
	if (v4) {
		const n = parseV4(v4[1]);
		if (n === null) return null;
		str = `${str.slice(0, -v4[1].length)}${(n >> 16n).toString(16)}:${(n & 0xffffn).toString(16)}`;
	}
	const halves = str.split('::');
	if (halves.length > 2) return null;
	const part = (h: string) => (h ? h.split(':') : []);
	const head = part(halves[0]);
	const back = halves.length === 2 ? part(halves[1]) : [];
	if ([...head, ...back].some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
	const groups = head.map((g) => parseInt(g, 16));
	const backs = back.map((g) => parseInt(g, 16));
	const have = groups.length + backs.length;
	if (halves.length === 1 && have !== 8) return null;
	if (halves.length === 2 && have > 7) return null;
	const all = [...groups, ...Array(8 - have).fill(0), ...backs];
	return all.reduce((n, g) => (n << 16n) | BigInt(g), 0n);
}

function v6Groups(n: bigint): number[] {
	return Array.from({ length: 8 }, (_, i) => Number((n >> BigInt((7 - i) * 16)) & 0xffffn));
}

export function formatV6(n: bigint): string {
	const g = v6Groups(n);
	let best = -1;
	let bestLen = 1;
	for (let i = 0; i < 8; ) {
		if (g[i] !== 0) {
			i++;
			continue;
		}
		let j = i;
		while (j < 8 && g[j] === 0) j++;
		if (j - i > bestLen) {
			best = i;
			bestLen = j - i;
		}
		i = j;
	}
	const hex = g.map((x) => x.toString(16));
	if (best < 0) return hex.join(':');
	return `${hex.slice(0, best).join(':')}::${hex.slice(best + bestLen).join(':')}`;
}

const inRange = (n: bigint, base: bigint, prefix: number, bits: number) => n >> BigInt(bits - prefix) === base >> BigInt(bits - prefix);

function kindV4(n: bigint): string {
	const r: [string, number, string][] = [
		['0.0.0.0', 8, '"This network" (0.0.0.0/8)'],
		['10.0.0.0', 8, 'Private (RFC 1918)'],
		['100.64.0.0', 10, 'Carrier-grade NAT (RFC 6598)'],
		['127.0.0.0', 8, 'Loopback'],
		['169.254.0.0', 16, 'Link-local'],
		['172.16.0.0', 12, 'Private (RFC 1918)'],
		['192.0.0.0', 24, 'IETF protocol assignments'],
		['192.0.2.0', 24, 'Documentation (TEST-NET-1)'],
		['192.168.0.0', 16, 'Private (RFC 1918)'],
		['198.18.0.0', 15, 'Benchmarking'],
		['198.51.100.0', 24, 'Documentation (TEST-NET-2)'],
		['203.0.113.0', 24, 'Documentation (TEST-NET-3)'],
		['224.0.0.0', 4, 'Multicast'],
		['255.255.255.255', 32, 'Limited broadcast'],
		['240.0.0.0', 4, 'Reserved']
	];
	for (const [base, p, label] of r) if (inRange(n, parseV4(base)!, p, 32)) return label;
	return 'Public';
}

function kindV6(n: bigint): string {
	if (n === 0n) return 'Unspecified';
	if (n === 1n) return 'Loopback';
	const r: [string, number, string][] = [
		['::ffff:0:0', 96, 'IPv4-mapped'],
		['64:ff9b::', 96, 'IPv4/IPv6 translation'],
		['2001:db8::', 32, 'Documentation'],
		['2001::', 32, 'Teredo'],
		['2002::', 16, '6to4'],
		['fc00::', 7, 'Unique local (private)'],
		['fe80::', 10, 'Link-local'],
		['ff00::', 8, 'Multicast'],
		['2000::', 3, 'Global unicast']
	];
	for (const [base, p, label] of r) if (inRange(n, parseV6(base)!, p, 128)) return label;
	return 'Reserved';
}

const bitsOf = (n: bigint, bits: number, group: number, sep: string) =>
	n
		.toString(2)
		.padStart(bits, '0')
		.replace(new RegExp(`(.{${group}})(?!$)`, 'g'), `$1${sep}`);

export function parseCidr(input: string): Subnet {
	const raw = input.trim();
	if (!raw) throw new Error('Type an address, like 192.168.1.10/24 or 2001:db8::/48.');
	let addr = raw;
	let prefixText: string | undefined;
	const mask = /^(\S+)\s+(\d{1,3}(?:\.\d{1,3}){3})$/.exec(raw);
	if (mask) {
		addr = mask[1];
		const m = parseV4(mask[2]);
		if (m === null) throw new Error('That netmask is not a valid IPv4 address.');
		const bin = m.toString(2).padStart(32, '0');
		if (!/^1*0*$/.test(bin)) throw new Error('A netmask has to be ones followed by zeros, like 255.255.255.0.');
		prefixText = String(bin.indexOf('0') === -1 ? 32 : bin.indexOf('0'));
	} else if (raw.includes('/')) {
		[addr, prefixText] = raw.split('/');
	}

	const v4 = parseV4(addr);
	const v6 = v4 === null ? parseV6(addr) : null;
	if (v4 === null && v6 === null) throw new Error(`"${addr}" is not a valid IPv4 or IPv6 address.`);
	const version = v4 !== null ? 4 : 6;
	const bits = version === 4 ? 32 : 128;
	const n = (v4 ?? v6)!;
	if (prefixText !== undefined && !/^\d{1,3}$/.test(prefixText)) throw new Error('The prefix after "/" has to be a number.');
	const prefix = prefixText === undefined ? bits : Number(prefixText);
	if (prefix > bits) throw new Error(`An IPv${version} prefix goes up to /${bits}.`);

	const full = (1n << BigInt(bits)) - 1n;
	const hostBits = BigInt(bits - prefix);
	const maskN = (full << hostBits) & full;
	const wild = full ^ maskN;
	const network = n & maskN;
	const top = network | wild;
	const total = 1n << hostBits;
	const fmt = version === 4 ? formatV4 : formatV6;

	let first = network;
	let last = top;
	let usable = total;
	if (version === 4 && prefix <= 30) {
		first = network + 1n;
		last = top - 1n;
		usable = total - 2n;
	}

	const expanded = version === 6 ? v6Groups(n).map((g) => g.toString(16).padStart(4, '0')).join(':') : fmt(n);
	const reverse =
		version === 4
			? `${fmt(n).split('.').reverse().join('.')}.in-addr.arpa`
			: `${expanded.replace(/:/g, '').split('').reverse().join('.')}.ip6.arpa`;

	return {
		version,
		input: raw,
		address: fmt(n),
		prefix,
		network: fmt(network),
		broadcast: version === 4 ? fmt(top) : null,
		first: fmt(first),
		last: fmt(last),
		netmask: fmt(maskN),
		wildcard: fmt(wild),
		total,
		usable,
		kind: version === 4 ? kindV4(n) : kindV6(n),
		addressBits: version === 4 ? bitsOf(n, 32, 8, '.') : bitsOf(n, 128, 16, ':'),
		maskBits: version === 4 ? bitsOf(maskN, 32, 8, '.') : bitsOf(maskN, 128, 16, ':'),
		reverse,
		expanded
	};
}

export function splitSubnet(s: Subnet, newPrefix: number, limit = 256): { list: string[]; count: bigint } {
	const bits = s.version === 4 ? 32 : 128;
	if (newPrefix < s.prefix || newPrefix > bits) return { list: [], count: 0n };
	const parse = s.version === 4 ? parseV4 : parseV6;
	const fmt = s.version === 4 ? formatV4 : formatV6;
	const base = parse(s.network)!;
	const count = 1n << BigInt(newPrefix - s.prefix);
	const step = 1n << BigInt(bits - newPrefix);
	const list: string[] = [];
	for (let i = 0n; i < count && i < BigInt(limit); i++) list.push(`${fmt(base + i * step)}/${newPrefix}`);
	return { list, count };
}
