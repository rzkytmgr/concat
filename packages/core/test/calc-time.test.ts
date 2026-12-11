import { describe, expect, it } from 'vitest';
import {
	dayOfYear,
	evaluate,
	formatResult,
	isoInZone,
	isoWeek,
	parseTime,
	relativeTime,
	zoneOffsetMinutes,
	zonedToUtc
} from '../src/index';

describe('calculator', () => {
	const ev = (s: string, o = {}) => formatResult(evaluate(s, o));
	it('follows precedence and associativity', () => {
		expect(ev('1 + 2 * 3')).toBe('7');
		expect(ev('(1 + 2) * 3')).toBe('9');
		expect(ev('2^3^2')).toBe('512');
		expect(ev('-2^2')).toBe('-4');
		expect(ev('2^-1')).toBe('0.5');
		expect(ev('10 - 4 - 3')).toBe('3');
		expect(ev('100 / 10 / 5')).toBe('2');
	});
	it('hides float noise', () => {
		expect(ev('0.1 + 0.2')).toBe('0.3');
		expect(ev('1/3')).toBe('0.333333333333');
		expect(ev('2^60')).toBe('1.15292150461e18');
		expect(ev('1e-12 * 3')).toBe('3e-12');
	});
	it('functions, constants, factorial, percent, mod and implicit multiplication', () => {
		expect(ev('sqrt(16) + abs(-3)')).toBe('7');
		expect(ev('sin(30)', { angle: 'deg' })).toBe('0.5');
		expect(ev('sin(pi)')).toBe('0');
		expect(ev('cos 180', { angle: 'deg' })).toBe('-1');
		expect(ev('5!')).toBe('120');
		expect(ev('200 * 15%')).toBe('30');
		expect(ev('-7 mod 3')).toBe('2');
		expect(ev('2pi')).toBe(formatResult(2 * Math.PI));
		expect(ev('3(4 + 1)')).toBe('15');
		expect(ev('nroot(-8, 3)')).toBe('-2');
		expect(ev('max(1, 9, 4)')).toBe('9');
		expect(ev('ans * 2', { ans: 21 })).toBe('42');
		expect(ev('6 × 7 ÷ 2 − 1')).toBe('20');
		expect(ev('2 ** 10')).toBe('1024');
		expect(ev('1_000 * 3')).toBe('3000');
	});
	it('reports mistakes clearly', () => {
		expect(() => evaluate('1 / 0')).toThrow(/Division by zero/);
		expect(() => evaluate('(1 + 2')).toThrow(/Missing “\)”/);
		expect(() => evaluate('2 + foo')).toThrow(/Unknown name “foo”/);
		expect(() => evaluate('3 $ 4')).toThrow(/position 3/);
		expect(() => evaluate('sqrt(-1)')).toThrow(/not a number/);
		expect(() => evaluate('tan(90)', { angle: 'deg' })).toThrow(/undefined/);
		expect(() => evaluate('alert(1)')).toThrow(/Unknown name/);
	});
});

describe('time', () => {
	it('guesses the unit from the number of digits', () => {
		expect(parseTime('1700000000')).toMatchObject({ ms: 1700000000000, unit: 's' });
		expect(parseTime('1700000000123')).toMatchObject({ ms: 1700000000123, unit: 'ms' });
		expect(parseTime('1700000000123456')).toMatchObject({ unit: 'us' });
		expect(parseTime('1700000000123456789').unit).toBe('ns');
		expect(parseTime('1700000000123456789').ms).toBeCloseTo(1700000000123.4568, 3);
		expect(parseTime('-86400').ms).toBe(-86400000);
		expect(parseTime('1.5', 's').ms).toBe(1500);
	});
	it('reads date strings', () => {
		expect(parseTime('2026-03-14T15:09:26Z').ms).toBe(Date.UTC(2026, 2, 14, 15, 9, 26));
		expect(parseTime('2026-03-14T15:09:26+07:00').ms).toBe(Date.UTC(2026, 2, 14, 8, 9, 26));
		expect(() => parseTime('next tuesday-ish')).toThrow(/ISO 8601/);
	});
	it('zone offsets follow daylight saving', () => {
		expect(zoneOffsetMinutes('Asia/Jakarta', Date.UTC(2026, 0, 1))).toBe(420);
		expect(zoneOffsetMinutes('Asia/Kolkata', Date.UTC(2026, 0, 1))).toBe(330);
		expect(zoneOffsetMinutes('America/New_York', Date.UTC(2026, 0, 15))).toBe(-300);
		expect(zoneOffsetMinutes('America/New_York', Date.UTC(2026, 6, 15))).toBe(-240);
		expect(zoneOffsetMinutes('UTC', 0)).toBe(0);
	});
	it('converts a wall time in a zone to an instant and back', () => {
		const ms = zonedToUtc('America/New_York', { year: 2026, month: 7, day: 4, hour: 9, minute: 30 });
		expect(new Date(ms).toISOString()).toBe('2026-07-04T13:30:00.000Z');
		expect(isoInZone(ms, 'Asia/Jakarta')).toBe('2026-07-04T20:30:00+07:00');
		expect(isoInZone(ms, 'UTC')).toBe('2026-07-04T13:30:00Z');
		const a = zonedToUtc('Europe/Berlin', { year: 2026, month: 3, day: 29, hour: 1, minute: 30 });
		const b = zonedToUtc('Europe/Berlin', { year: 2026, month: 3, day: 29, hour: 3, minute: 30 });
		expect(new Date(a).toISOString()).toBe('2026-03-29T00:30:00.000Z');
		expect(new Date(b).toISOString()).toBe('2026-03-29T01:30:00.000Z');
	});
	it('week numbers, day of year and relative time', () => {
		expect(isoWeek(Date.UTC(2026, 0, 1))).toEqual({ year: 2026, week: 1 });
		expect(isoWeek(Date.UTC(2027, 0, 1))).toEqual({ year: 2026, week: 53 });
		expect(dayOfYear(Date.UTC(2026, 11, 31))).toBe(365);
		const now = Date.UTC(2026, 0, 1);
		expect(relativeTime(now - 3 * 3600e3, now)).toBe('3 hours ago');
		expect(relativeTime(now + 2 * 864e5, now)).toBe('in 2 days');
	});
});
