<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { dateDiff, dayOfYear, isoWeek, parseLocalDateTime, shiftDate } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';

	let mode = $state<'between' | 'shift'>('between');
	let withTime = $state(false);
	let start = $state('2026-01-01');
	let end = $state('2026-12-31');
	let includeEnd = $state(false);
	let base = $state('2026-01-01');
	let direction = $state<'add' | 'sub'>('add');
	let amounts = $state({ years: 0, months: 0, weeks: 0, days: 30, hours: 0, minutes: 0 });
	let business = $state(false);

	const pad = (n: number) => String(n).padStart(2, '0');
	const today = () => {
		const d = new Date();
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	};
	const nowStamp = () => {
		const d = new Date();
		return `${today()}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	};
	const stamp = () => (withTime ? nowStamp() : today());

	onMount(() => {
		start = today();
		const d = new Date();
		d.setMonth(d.getMonth() + 3);
		end = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
		base = today();
	});

	$effect(() => {
		const t = withTime;
		const fix = (v: string) => (!v ? v : t ? (v.includes('T') ? v : `${v}T00:00`) : v.slice(0, 10));
		untrack(() => {
			start = fix(start);
			end = fix(end);
			base = fix(base);
		});
	});

	const a = $derived(parseLocalDateTime(start));
	const b = $derived(parseLocalDateTime(end));
	const diff = $derived(a !== null && b !== null ? dateDiff(a, b, includeEnd && !withTime) : null);

	const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
	const sentence = $derived.by(() => {
		if (!diff) return '';
		const parts: string[] = [];
		if (diff.years) parts.push(plural(diff.years, 'year'));
		if (diff.months) parts.push(plural(diff.months, 'month'));
		if (diff.days || (!parts.length && !withTime)) parts.push(plural(diff.days, 'day'));
		if (withTime) {
			if (diff.hours) parts.push(plural(diff.hours, 'hour'));
			if (diff.minutes || !parts.length) parts.push(plural(diff.minutes, 'minute'));
		}
		return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
	});

	const num = (n: number, d = 2) => Number(n.toFixed(d)).toLocaleString();

	const baseT = $derived(parseLocalDateTime(base));
	const sign = $derived(direction === 'add' ? 1 : -1);
	const shifted = $derived(
		baseT !== null
			? shiftDate(
					baseT,
					{
						years: sign * (amounts.years || 0),
						months: sign * (amounts.months || 0),
						weeks: sign * (amounts.weeks || 0),
						days: sign * (amounts.days || 0),
						hours: withTime ? sign * (amounts.hours || 0) : 0,
						minutes: withTime ? sign * (amounts.minutes || 0) : 0
					},
					business
				)
			: null
	);

	const long = (t: number) =>
		new Date(t).toLocaleString(undefined, {
			timeZone: 'UTC',
			weekday: 'long',
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
		});
	const isoOf = (t: number) => new Date(t).toISOString().slice(0, withTime ? 16 : 10);

	const FIELDS = [
		['years', 'Years'],
		['months', 'Months'],
		['weeks', 'Weeks'],
		['days', 'Days'],
		['hours', 'Hours'],
		['minutes', 'Minutes']
	] as const;
</script>

<div class="opts">
	<Segmented
		label="Mode"
		bind:value={mode}
		options={[
			{ value: 'between', label: 'Time between dates' },
			{ value: 'shift', label: 'Add or subtract' }
		]}
	/>
	<label class="switch"><input type="checkbox" bind:checked={withTime} /> Include time of day</label>
</div>

{#if mode === 'between'}
	<section class="card">
		<div class="pair">
			<div class="field">
				<label class="field-label" for="dc-start">Start</label>
				<div class="row">
					<input id="dc-start" class="input" type={withTime ? 'datetime-local' : 'date'} bind:value={start} />
					<button type="button" class="btn quiet" onclick={() => (start = stamp())}>{withTime ? 'Now' : 'Today'}</button>
				</div>
			</div>
			<button type="button" class="btn swap" onclick={() => ([start, end] = [end, start])} title="Swap the dates" aria-label="Swap the dates">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
			</button>
			<div class="field">
				<label class="field-label" for="dc-end">End</label>
				<div class="row">
					<input id="dc-end" class="input" type={withTime ? 'datetime-local' : 'date'} bind:value={end} />
					<button type="button" class="btn quiet" onclick={() => (end = stamp())}>{withTime ? 'Now' : 'Today'}</button>
				</div>
			</div>
		</div>
		{#if !withTime}
			<label class="switch incl"><input type="checkbox" bind:checked={includeEnd} /> Count the end date too</label>
		{/if}
	</section>

	{#if diff}
		<p class="answer" aria-live="polite">
			{sentence}{#if diff.sign < 0}<span class="back"> (the end is before the start)</span>{/if}
		</p>
		<div class="stats">
			<div class="stat"><strong>{num(diff.totalDays)}</strong><span>days</span></div>
			<div class="stat"><strong>{num(diff.totalWeeks)}</strong><span>weeks</span></div>
			<div class="stat"><strong>{num(diff.totalHours, 0)}</strong><span>hours</span></div>
			<div class="stat"><strong>{num(diff.totalMinutes, 0)}</strong><span>minutes</span></div>
			<div class="stat"><strong>{num(diff.weekdays, 0)}</strong><span>weekdays (Mon–Fri)</span></div>
			<div class="stat"><strong>{num(diff.weekendDays, 0)}</strong><span>weekend days</span></div>
		</div>
	{:else}
		<p class="notice is-error top" role="alert">Pick two valid dates.</p>
	{/if}
{:else}
	<section class="card">
		<div class="shift">
			<div class="field">
				<label class="field-label" for="dc-base">Start from</label>
				<div class="row">
					<input id="dc-base" class="input" type={withTime ? 'datetime-local' : 'date'} bind:value={base} />
					<button type="button" class="btn quiet" onclick={() => (base = stamp())}>{withTime ? 'Now' : 'Today'}</button>
				</div>
			</div>
			<div class="field">
				<span class="field-label">Then</span>
				<Segmented
					label="Add or subtract"
					bind:value={direction}
					options={[
						{ value: 'add', label: 'Add' },
						{ value: 'sub', label: 'Subtract' }
					]}
				/>
			</div>
		</div>
		<div class="amounts">
			{#each FIELDS as [k, label] (k)}
				{#if withTime || (k !== 'hours' && k !== 'minutes')}
					<div class="field">
						<label class="field-label" for="dc-{k}">{label}</label>
						<input id="dc-{k}" class="input num" type="number" min="0" step="1" bind:value={amounts[k]} />
					</div>
				{/if}
			{/each}
		</div>
		<label class="switch incl"><input type="checkbox" bind:checked={business} /> Count weeks and days as working days only</label>
	</section>

	{#if shifted !== null}
		<p class="answer" aria-live="polite">{long(shifted)}</p>
		<div class="stats">
			<div class="stat"><strong>{isoOf(shifted)}</strong><span>ISO 8601</span></div>
			<div class="stat"><strong>{dayOfYear(shifted)}</strong><span>day of the year</span></div>
			<div class="stat"><strong>W{isoWeek(shifted).week}</strong><span>ISO week {isoWeek(shifted).year}</span></div>
		</div>
	{/if}
{/if}

<div class="notes">
	<p>
		Months have different lengths, so “1 month” is counted on the calendar: from 31 January, one month later is the last day
		of February. The years, months and days add up to the exact span, while the totals below them are the same span in a
		single unit. With “Count the end date too”, both the first and last day are included, as when counting the days of a
		trip.
	</p>
	<p>
		Working days are Monday to Friday; public holidays differ by country and aren’t taken into account. Dates are treated
		as calendar dates without a time zone, so a change to or from daylight saving time doesn’t add or remove an hour.
	</p>
</div>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px 28px;
		margin-bottom: 20px;
	}
	.card {
		padding: 20px 24px;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: 16px;
		align-items: end;
	}
	.row {
		display: flex;
		gap: 8px;
	}
	.row .input {
		flex: 1;
		min-width: 0;
	}
	.swap {
		width: 36px;
		padding: 0;
		margin-bottom: 3px;
	}
	.incl {
		margin-top: 16px;
	}
	.shift {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 28px;
		align-items: flex-end;
	}
	.shift .field:first-child {
		flex: 1;
		min-width: 260px;
		max-width: 420px;
	}
	.amounts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
		gap: 12px 16px;
		margin-top: 18px;
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.answer {
		margin: 28px 0 0;
		font-size: 26px;
		line-height: 1.3;
		font-weight: 500;
	}
	.back {
		font-size: 15px;
		color: var(--muted);
		font-weight: 400;
	}
	.top {
		margin-top: 16px;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 12px;
		margin-top: 18px;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 18px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
	}
	.stat strong {
		font-size: 20px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.stat span {
		font-size: 13px;
		color: var(--muted);
	}
	@media (max-width: 760px) {
		.pair {
			grid-template-columns: 1fr;
		}
		.swap {
			justify-self: center;
			transform: rotate(90deg);
		}
	}
</style>
