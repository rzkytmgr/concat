<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { onMount } from 'svelte';
	import {
		dayOfYear,
		isoInZone,
		isoWeek,
		parseTime,
		relativeTime,
		zonedToUtc,
		type TimeUnit
	} from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import ValueList from '#lib/components/ValueList.svelte';
	import ZoneSelect from '#lib/components/ZoneSelect.svelte';

	let localZone = $state('UTC');

	let now = $state<number | null>(null);
	let input = $state('');
	let unit = $state<TimeUnit | 'auto'>('auto');
	let zone = $state('UTC');

	onMount(() => {
		localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
		zone = localZone;
		fromZone = localZone;
		now = Date.now();
		input = String(Math.floor(now / 1000));
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	const parsed = $derived.by(() => {
		if (!input.trim()) return { error: '' };
		try {
			return { ...parseTime(input, unit), error: '' };
		} catch (e) {
			return { error: (e as Error).message };
		}
	});

	const rows = $derived.by(() => {
		if (!('ms' in parsed) || parsed.ms === undefined) return [];
		const ms = parsed.ms;
		const week = isoWeek(ms);
		const full = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(ms);
		return [
			{ name: 'Unix seconds', value: String(Math.floor(ms / 1000)) },
			{ name: 'Unix milliseconds', value: String(Math.round(ms)) },
			{ name: 'ISO 8601, UTC', value: new Date(ms).toISOString() },
			{ name: 'ISO 8601', note: zone, value: isoInZone(ms, zone) },
			{ name: 'Readable', note: zone, value: full },
			{ name: 'RFC 7231 / HTTP', note: 'Also RFC 2822 style', value: new Date(ms).toUTCString() },
			{ name: 'Relative', value: now === null ? '' : relativeTime(ms, now) },
			{ name: 'Calendar', value: `Day ${dayOfYear(ms)} of the year, ISO week ${week.week} of ${week.year}` }
		];
	});

	let date = $state('');
	let time = $state('09:00:00');
	let fromZone = $state('UTC');
	onMount(() => {
		const d = new Date();
		date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	});
	const back = $derived.by(() => {
		const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
		const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
		if (!dm || !tm) return [];
		const ms = zonedToUtc(fromZone, {
			year: +dm[1],
			month: +dm[2],
			day: +dm[3],
			hour: +tm[1],
			minute: +tm[2],
			second: +(tm[3] ?? 0)
		});
		return [
			{ name: 'Unix seconds', value: String(Math.floor(ms / 1000)) },
			{ name: 'Unix milliseconds', value: String(ms) },
			{ name: 'ISO 8601, UTC', value: new Date(ms).toISOString() }
		];
	});
</script>

<section class="card now" aria-label="Current Unix time">
	<div class="now-body">
		<span class="label">Unix time now</span>
		<span class="clock">{now === null ? '…' : Math.floor(now / 1000)}</span>
		<span class="sub">{now === null ? '' : `${now} ms`}</span>
	</div>
	<div class="now-actions">
		<CopyButton value={now === null ? '' : String(Math.floor(now / 1000))} label="Copy current Unix time" />
		<button type="button" class="btn" onclick={() => now !== null && ((input = String(Math.floor(now / 1000))), (unit = 'auto'))}>Use</button>
	</div>
</section>

<section class="card block" aria-labelledby="ts-title">
	<div class="card-head"><h2 class="card-title" id="ts-title">Timestamp or date to everything</h2></div>
	<div class="card-body">
		<div class="fields">
			<div class="field grow">
				<label class="field-label" for="ts-in">Timestamp or date</label>
				<input id="ts-in" class="input is-data" bind:value={input} spellcheck="false" autocomplete="off" placeholder="1773500966 or 2026-03-14T15:09:26Z" />
			</div>
			<div class="field">
				<label class="field-label" for="ts-unit">Read numbers as</label>
				<Dropdown
					id="ts-unit"
					variant="field"
					label="Read numbers as"
					bind:value={unit}
					options={[
						{ value: 'auto', label: 'Guess from length' },
						{ value: 's', label: 'Seconds' },
						{ value: 'ms', label: 'Milliseconds' },
						{ value: 'us', label: 'Microseconds' },
						{ value: 'ns', label: 'Nanoseconds' }
					]}
				/>
			</div>
			<ZoneSelect id="ts-zone" label="Show in time zone" bind:value={zone} />
		</div>
		{#if parsed.error}
			<p class="err" role="alert">{parsed.error}</p>
		{:else if 'readAs' in parsed}
			<p class="read">Read as: {parsed.readAs}</p>
		{/if}
	</div>
	<ValueList {rows} mono={false} empty="Enter a timestamp above" />
</section>

<section class="card block" aria-labelledby="back-title">
	<div class="card-head"><h2 class="card-title" id="back-title">Date and time to timestamp</h2></div>
	<div class="card-body">
		<div class="fields">
			<div class="field">
				<label class="field-label" for="back-date">Date</label>
				<input id="back-date" class="input" type="date" bind:value={date} />
			</div>
			<div class="field">
				<label class="field-label" for="back-time">Time</label>
				<input id="back-time" class="input" type="time" step="1" bind:value={time} />
			</div>
			<ZoneSelect id="back-zone" label="In time zone" bind:value={fromZone} />
		</div>
	</div>
	<ValueList rows={back} empty="Pick a date" />
</section>

<div class="notes">
	<p>
		Unix time counts seconds since 1 January 1970, 00:00 UTC, and is the same everywhere on Earth at a given moment; only
		its display depends on the time zone. When “Guess from length” is on, 10 digits are read as seconds, 13 as
		milliseconds (JavaScript, Java), 16 as microseconds (Python, PostgreSQL) and 19 as nanoseconds (Go).
	</p>
	<p>
		A date without an offset, like <code>2026-03-14T15:09</code>, is read in your own time zone ({localZone}); a bare
		date like <code>2026-03-14</code> is read as midnight UTC, as the ISO standard says. Leap seconds are not counted,
		which matches how every operating system keeps Unix time.
	</p>
</div>

<style>
	.now {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 20px 24px;
	}
	.now-body {
		display: flex;
		flex-direction: column;
	}
	.label {
		font-size: 13px;
		color: var(--faint);
	}
	.clock {
		font-family: var(--font-mono);
		font-size: 30px;
		font-variant-numeric: tabular-nums;
	}
	.sub {
		font-size: 13px;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.now-actions {
		display: flex;
		gap: 8px;
	}
	.block {
		margin-top: 24px;
	}
	h2 {
		margin: 0;
	}
	.fields {
		align-items: flex-end;
	}
	.read {
		margin: 12px 0 0;
		font-size: 13.5px;
		color: var(--muted);
	}
	.err {
		margin: 12px 0 0;
		font-size: 14px;
		color: var(--danger);
	}
	.card-body + :global(dl) {
		border-top: 1px solid var(--line);
	}
</style>
