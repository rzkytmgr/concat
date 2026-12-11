
export type TimeUnit = 's' | 'ms' | 'us' | 'ns';

export interface ParsedTime {
	ms: number;
	unit?: TimeUnit;
	readAs: string;
}

export function parseTime(input: string, unit: TimeUnit | 'auto' = 'auto'): ParsedTime {
	const s = input.trim();
	if (!s) throw new Error('Enter a timestamp or a date.');
	if (/^[-+]?\d+(\.\d+)?$/.test(s)) {
		const n = Number(s);
		const digits = s.replace(/^[-+]/, '').split('.')[0].length;
		const u: TimeUnit = unit !== 'auto' ? unit : digits <= 11 ? 's' : digits <= 14 ? 'ms' : digits <= 17 ? 'us' : 'ns';
		const ms = u === 's' ? n * 1000 : u === 'ms' ? n : u === 'us' ? n / 1000 : n / 1e6;
		if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) throw new Error('That timestamp is outside the range a date can show.');
		const names = { s: 'seconds', ms: 'milliseconds', us: 'microseconds', ns: 'nanoseconds' };
		return { ms, unit: u, readAs: `Unix time in ${names[u]}` };
	}
	const ms = Date.parse(s);
	if (Number.isNaN(ms)) throw new Error('Couldn’t read that as a date. Try ISO 8601, like 2026-03-14T15:09:26Z.');
	const hasZone = /(z|[+-]\d{2}:?\d{2}|gmt|utc)$/i.test(s) || /\b(gmt|utc)\b/i.test(s);
	const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
	return {
		ms,
		readAs: dateOnly ? 'A date (midnight UTC)' : hasZone ? 'A date with its offset' : 'A date in your local time'
	};
}

export function zoneOffsetMinutes(timeZone: string, ms: number): number {
	const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
		.formatToParts(new Date(ms))
		.find((p) => p.type === 'timeZoneName')?.value;
	const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name ?? '');
	if (!m) return 0;
	return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

export function formatOffset(minutes: number): string {
	const sign = minutes < 0 ? '-' : '+';
	const a = Math.abs(minutes);
	return `${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

export function zonedParts(timeZone: string, ms: number) {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			weekday: 'short'
		})
			.formatToParts(new Date(ms))
			.map((p) => [p.type, p.value])
	);
	return {
		year: Number(parts.year),
		month: Number(parts.month),
		day: Number(parts.day),
		hour: Number(parts.hour),
		minute: Number(parts.minute),
		second: Number(parts.second),
		weekday: parts.weekday as string
	};
}

export function zonedToUtc(
	timeZone: string,
	w: { year: number; month: number; day: number; hour: number; minute: number; second?: number }
): number {
	const naive = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second ?? 0);
	let ms = naive - zoneOffsetMinutes(timeZone, naive) * 60000;
	ms = naive - zoneOffsetMinutes(timeZone, ms) * 60000;
	return ms;
}

export function isoInZone(ms: number, timeZone: string): string {
	const p = zonedParts(timeZone, ms);
	const pad = (n: number, w = 2) => String(n).padStart(w, '0');
	const off = zoneOffsetMinutes(timeZone, ms);
	return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${off === 0 ? 'Z' : formatOffset(off)}`;
}

export function isoWeek(ms: number): { year: number; week: number } {
	const d = new Date(ms);
	const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
	const day = t.getUTCDay() || 7;
	t.setUTCDate(t.getUTCDate() + 4 - day);
	const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1);
	return { year: t.getUTCFullYear(), week: Math.ceil(((t.getTime() - yearStart) / 864e5 + 1) / 7) };
}

export function dayOfYear(ms: number): number {
	const d = new Date(ms);
	return Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
}

export function relativeTime(ms: number, now = Date.now(), locale = 'en'): string {
	const diff = (ms - now) / 1000;
	const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		['year', 31536000],
		['month', 2592000],
		['week', 604800],
		['day', 86400],
		['hour', 3600],
		['minute', 60],
		['second', 1]
	];
	for (const [u, secs] of units) {
		if (Math.abs(diff) >= secs || u === 'second') return rtf.format(Math.round(diff / secs), u);
	}
	return '';
}

export function timeZones(): string[] {
	try {
		const list = Intl.supportedValuesOf('timeZone');
		return list.includes('UTC') ? list : ['UTC', ...list];
	} catch {
		return ['UTC'];
	}
}
