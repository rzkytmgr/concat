export interface JsonChange {
	path: string;
	pointer: string;
	kind: 'added' | 'removed' | 'changed';
	before?: unknown;
	after?: unknown;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function canonicalJson(v: unknown, indent: number | undefined = undefined): string {
	const sort = (x: unknown): unknown =>
		Array.isArray(x)
			? x.map(sort)
			: isObj(x)
				? Object.fromEntries(
						Object.keys(x)
							.sort()
							.map((k) => [k, sort(x[k])])
					)
				: x;
	return JSON.stringify(sort(v), null, indent) ?? 'undefined';
}

function pathKey(base: string, key: string): string {
	return /^[A-Za-z_$][\w$]*$/.test(key) ? `${base}.${key}` : `${base}[${JSON.stringify(key)}]`;
}

export function jsonDiff(a: unknown, b: unknown, { ignoreArrayOrder = false } = {}): JsonChange[] {
	const out: JsonChange[] = [];
	const walk = (x: unknown, y: unknown, path: string, ptr: string) => {
		if (Array.isArray(x) && Array.isArray(y)) {
			let xs = x;
			let ys = y;
			if (ignoreArrayOrder) {
				const key = (v: unknown) => canonicalJson(v);
				xs = [...x].sort((p, q) => (key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0));
				ys = [...y].sort((p, q) => (key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0));
			}
			const n = Math.max(xs.length, ys.length);
			for (let i = 0; i < n; i++) {
				const p = `${path}[${i}]`;
				const q = `${ptr}/${i}`;
				if (i >= xs.length) out.push({ path: p, pointer: q, kind: 'added', after: ys[i] });
				else if (i >= ys.length) out.push({ path: p, pointer: q, kind: 'removed', before: xs[i] });
				else walk(xs[i], ys[i], p, q);
			}
			return;
		}
		if (isObj(x) && isObj(y)) {
			const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])];
			for (const k of keys) {
				const p = pathKey(path, k);
				const q = `${ptr}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`;
				if (!(k in y)) out.push({ path: p, pointer: q, kind: 'removed', before: x[k] });
				else if (!(k in x)) out.push({ path: p, pointer: q, kind: 'added', after: y[k] });
				else walk(x[k], y[k], p, q);
			}
			return;
		}
		if (!Object.is(x, y) && canonicalJson(x) !== canonicalJson(y)) out.push({ path, pointer: ptr, kind: 'changed', before: x, after: y });
	};
	walk(a, b, '$', '');
	return out;
}

export type PatchOp = { op: 'add' | 'remove' | 'replace'; path: string; value?: unknown };

export function toJsonPatch(changes: JsonChange[]): PatchOp[] {
	const ops: PatchOp[] = [];
	const removes: PatchOp[] = [];
	for (const c of changes) {
		if (c.kind === 'removed') removes.push({ op: 'remove', path: c.pointer });
		else if (c.kind === 'added') ops.push({ op: 'add', path: c.pointer, value: c.after });
		else ops.push({ op: 'replace', path: c.pointer, value: c.after });
	}
	return [...ops, ...removes.reverse()];
}

export function minifyHtml(html: string, { removeComments = true, collapseWhitespace = true } = {}): string {
	const kept: string[] = [];
	const keep = (s: string) => `\u0000${kept.push(s) - 1}\u0000`;
	let s = html.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>/gi, keep);
	s = s.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, keep);
	if (removeComments) s = s.replace(/<!--[\s\S]*?-->/g, '');
	if (collapseWhitespace) {
		s = s.replace(/\s+/g, ' ');
		const block =
			'html|head|body|div|p|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|section|article|header|footer|nav|main|aside|h[1-6]|meta|link|title|base|br|hr|form|fieldset|legend|select|option|optgroup|figure|figcaption|blockquote|dl|dt|dd|address|details|summary|dialog|picture|source|template|noscript|svg|!doctype';
		s = s.replace(new RegExp(`\\s*(</?(?:${block})\\b[^>]*>)\\s*`, 'gi'), '$1');
		s = s.replace(/\s*(\u0000\d+\u0000)\s*/g, (m, k: string) => {
			const i = Number(k.slice(1, -1));
			return /^<(script|style|pre)/i.test(kept[i]) ? k : m.replace(/\s+/g, ' ');
		});
		s = s.trim();
	}
	return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => kept[Number(i)]);
}

export interface CronItem {
	start: number;
	end: number;
	step: number;
	star: boolean;
}

export interface CronField {
	items: CronItem[];
	values: Set<number>;
	star: boolean;
	raw: string;
}

export interface Cron {
	seconds: CronField | null;
	minute: CronField;
	hour: CronField;
	dom: CronField;
	month: CronField;
	dow: CronField;
	macro: string | null;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MACROS: Record<string, string> = {
	'@yearly': '0 0 1 1 *',
	'@annually': '0 0 1 1 *',
	'@monthly': '0 0 1 * *',
	'@weekly': '0 0 * * 0',
	'@daily': '0 0 * * *',
	'@midnight': '0 0 * * *',
	'@hourly': '0 * * * *'
};

function parseField(raw: string, name: string, min: number, max: number, names?: string[]): CronField {
	if (!raw) throw new Error(`The ${name} field is empty.`);
	if (/[LW#]/i.test(raw.replace(/[A-Z]{3}/gi, (m) => (names?.includes(m.toUpperCase()) ? '' : m))))
		throw new Error(`"${raw}" in the ${name} field uses L, W or #, which only Quartz-style schedulers understand.`);
	const num = (t: string) => {
		const up = t.toUpperCase();
		if (names) {
			const i = names.indexOf(up);
			if (i >= 0) return i + (min === 1 ? 1 : 0);
		}
		if (!/^\d+$/.test(t)) throw new Error(`"${t}" is not a valid value for the ${name} field.`);
		return Number(t);
	};
	const top = name === 'day of week' ? 7 : max;
	const items: CronItem[] = [];
	const values = new Set<number>();
	for (const part of raw.split(',')) {
		if (!part) throw new Error(`The ${name} field has an empty item in "${raw}".`);
		const [range, stepText, extra] = part.split('/');
		if (extra !== undefined) throw new Error(`"${part}" has more than one "/".`);
		let step = 1;
		if (stepText !== undefined) {
			if (!/^\d+$/.test(stepText) || Number(stepText) === 0) throw new Error(`The step in "${part}" has to be a whole number above 0.`);
			step = Number(stepText);
		}
		let start: number;
		let end: number;
		const star = range === '*' || range === '?';
		if (star) {
			start = min;
			end = max;
		} else if (range.includes('-')) {
			const [a, b] = range.split('-');
			start = num(a);
			end = num(b);
		} else {
			start = num(range);
			end = stepText !== undefined ? max : start;
		}
		for (const v of [start, end]) {
			if (v < min || v > top) throw new Error(`${v} is out of range for the ${name} field (${min}–${top}).`);
		}
		if (start > end) throw new Error(`The range "${range}" in the ${name} field runs backwards.`);
		items.push({ start, end, step, star });
		for (let v = start; v <= end; v += step) values.add(name === 'day of week' && v === 7 ? 0 : v);
	}
	return { items, values, star: raw.startsWith('*') || raw === '?', raw };
}

export function parseCron(expr: string): Cron {
	let text = expr.trim().replace(/\s+/g, ' ');
	if (!text) throw new Error('Type a cron expression, like */15 * * * *.');
	let macro: string | null = null;
	if (text.startsWith('@')) {
		const m = text.toLowerCase();
		if (m === '@reboot') throw new Error('@reboot runs once when the machine starts, so it has no schedule to show.');
		if (!MACROS[m]) throw new Error(`"${text}" is not a known shortcut. Try @hourly, @daily, @weekly, @monthly or @yearly.`);
		macro = m;
		text = MACROS[m];
	}
	const f = text.split(' ');
	if (f.length !== 5 && f.length !== 6) {
		throw new Error(`A cron expression has 5 fields (minute, hour, day of month, month, day of week), or 6 with seconds first. This has ${f.length}.`);
	}
	const sec = f.length === 6 ? parseField(f.shift()!, 'second', 0, 59) : null;
	return {
		seconds: sec,
		minute: parseField(f[0], 'minute', 0, 59),
		hour: parseField(f[1], 'hour', 0, 23),
		dom: parseField(f[2], 'day of month', 1, 31),
		month: parseField(f[3], 'month', 1, 12, MONTHS),
		dow: parseField(f[4], 'day of week', 0, 6, DAYS),
		macro
	};
}

const pad = (n: number) => String(n).padStart(2, '0');

function listWords(xs: string[]): string {
	if (xs.length <= 1) return xs.join('');
	return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

function describeItems(field: CronField, unit: string, plural: string, label: (n: number) => string): string {
	const parts = field.items.map((it) => {
		if (it.star && it.step === 1) return `every ${unit}`;
		if (it.star) return `every ${it.step} ${plural}`;
		if (it.start === it.end) return label(it.start);
		if (it.step === 1) return `${label(it.start)} through ${label(it.end)}`;
		return `every ${it.step} ${plural} from ${label(it.start)} through ${label(it.end)}`;
	});
	return listWords(parts);
}

const singles = (f: CronField) => f.items.every((i) => i.start === i.end && !i.star);

export function describeCron(c: Cron): string {
	const time = (() => {
		const sec = c.seconds && !(c.seconds.items.length === 1 && c.seconds.items[0].start === 0 && c.seconds.items[0].end === 0);
		const secText = c.seconds && sec ? describeItems(c.seconds, 'second', 'seconds', (n) => `second ${n}`) : '';
		const prefix = secText ? `${secText[0].toUpperCase()}${secText.slice(1)}, ` : '';
		if (singles(c.minute) && singles(c.hour) && c.minute.values.size * c.hour.values.size <= 6) {
			const times: string[] = [];
			for (const h of [...c.hour.values].sort((a, b) => a - b)) for (const m of [...c.minute.values].sort((a, b) => a - b)) times.push(`${pad(h)}:${pad(m)}`);
			return `${prefix}${prefix ? 'at' : 'At'} ${listWords(times)}`;
		}
		const min = c.minute.star && c.minute.items[0].step === 1 ? 'every minute' : describeItems(c.minute, 'minute', 'minutes', (n) => `minute ${n}`);
		const minText = singles(c.minute) ? `at ${c.minute.values.size > 1 ? 'minutes' : 'minute'} ${listWords([...c.minute.values].sort((a, b) => a - b).map(String))}` : min;
		let hourText = '';
		if (c.hour.star && c.hour.items[0].step === 1) hourText = singles(c.minute) ? ' past every hour' : '';
		else if (c.hour.star) hourText = ` past every ${c.hour.items[0].step} hours`;
		else if (singles(c.hour)) hourText = c.minute.star && c.minute.items[0].step === 1 && c.hour.values.size === 1
			? ` from ${pad([...c.hour.values][0])}:00 to ${pad([...c.hour.values][0])}:59`
			: ` past hour ${listWords([...c.hour.values].sort((a, b) => a - b).map(String))}`;
		else hourText = `, ${describeItems(c.hour, 'hour', 'hours', (n) => `${pad(n)}:00`)}`.replace(/(\d\d:00) through (\d\d):00/g, '$1 through $2:59');
		const s = `${minText}${hourText}`;
		return prefix ? `${prefix}${s}` : `${s[0].toUpperCase()}${s.slice(1)}`;
	})();

	const day: string[] = [];
	const domText = c.dom.star ? '' : `on ${describeItems(c.dom, 'day', 'days', (n) => `day ${n}`)} of the month`;
	const dowText = c.dow.star ? '' : `on ${describeItems(c.dow, 'day', 'days', (n) => DAY_NAMES[n % 7])}`;
	if (domText && dowText) day.push(`${domText}, or ${dowText}`);
	else if (domText) day.push(domText);
	else if (dowText) day.push(dowText);
	if (!c.month.star) day.push(`in ${describeItems(c.month, 'month', 'months', (n) => MONTH_NAMES[n - 1])}`);
	return [time, ...day].join(', ');
}

export function nextCronRuns(c: Cron, from: Date, count = 10, utc = false): Date[] {
	const d = new Date(from.getTime());
	const get = {
		y: () => (utc ? d.getUTCFullYear() : d.getFullYear()),
		mo: () => (utc ? d.getUTCMonth() : d.getMonth()) + 1,
		day: () => (utc ? d.getUTCDate() : d.getDate()),
		dow: () => (utc ? d.getUTCDay() : d.getDay()),
		h: () => (utc ? d.getUTCHours() : d.getHours()),
		mi: () => (utc ? d.getUTCMinutes() : d.getMinutes()),
		s: () => (utc ? d.getUTCSeconds() : d.getSeconds())
	};
	const set = (y: number, mo: number, day: number, h: number, mi: number, s: number) => {
		if (utc) d.setTime(Date.UTC(y, mo - 1, day, h, mi, s));
		else d.setTime(new Date(y, mo - 1, day, h, mi, s).getTime());
	};
	const withSec = !!c.seconds;
	if (withSec) set(get.y(), get.mo(), get.day(), get.h(), get.mi(), get.s() + 1);
	else set(get.y(), get.mo(), get.day(), get.h(), get.mi() + 1, 0);

	const dayOk = () => {
		const domOk = c.dom.values.has(get.day());
		const dowOk = c.dow.values.has(get.dow());
		if (c.dom.star && c.dow.star) return true;
		if (c.dom.star) return dowOk;
		if (c.dow.star) return domOk;
		return domOk || dowOk;
	};

	const out: Date[] = [];
	const limit = from.getFullYear() + 30;
	let guard = 0;
	while (out.length < count && guard++ < 200_000) {
		if (get.y() > limit) break;
		if (!c.month.values.has(get.mo())) {
			set(get.y(), get.mo() + 1, 1, 0, 0, 0);
			continue;
		}
		if (!dayOk()) {
			set(get.y(), get.mo(), get.day() + 1, 0, 0, 0);
			continue;
		}
		if (!c.hour.values.has(get.h())) {
			const before = get.h();
			set(get.y(), get.mo(), get.day(), get.h() + 1, 0, 0);
			if (get.h() === before) set(get.y(), get.mo(), get.day(), get.h() + 2, 0, 0);
			continue;
		}
		if (!c.minute.values.has(get.mi())) {
			set(get.y(), get.mo(), get.day(), get.h(), get.mi() + 1, 0);
			continue;
		}
		if (withSec && !c.seconds!.values.has(get.s())) {
			set(get.y(), get.mo(), get.day(), get.h(), get.mi(), get.s() + 1);
			continue;
		}
		out.push(new Date(d.getTime()));
		if (withSec) set(get.y(), get.mo(), get.day(), get.h(), get.mi(), get.s() + 1);
		else set(get.y(), get.mo(), get.day(), get.h(), get.mi() + 1, 0);
	}
	return out;
}
