<script lang="ts">
	import { onMount } from 'svelte';
	import { formatOffset, timeZones, zonedParts, zonedToUtc, zoneOffsetMinutes } from '@concat/core';
	import ZoneSelect from '#lib/components/ZoneSelect.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { loadJson, saveJson } from '#lib/storage.js';

	const known = new Set(timeZones());
	const starter = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'];

	let refZone = $state('UTC');
	let refDate = $state('');
	let refHour = $state(9);
	let refMinute = $state(0);
	let zones = $state<string[]>(starter);
	let adding = $state('');
	let ready = $state(false);

	const pad = (n: number) => String(n).padStart(2, '0');

	function setNow() {
		const p = zonedParts(refZone, Date.now());
		refDate = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
		refHour = p.hour;
		refMinute = p.minute;
	}

	onMount(() => {
		const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
		refZone = localZone;
		const defaults = [...new Set([localZone, ...starter])];
		zones = loadJson('time-zones', defaults, (v): v is string[] => Array.isArray(v) && v.every((z) => known.has(z)));
		setNow();
		ready = true;
	});
	$effect(() => {
		const z = $state.snapshot(zones);
		if (ready) saveJson('time-zones', z);
	});

	const day = $derived.by(() => {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(refDate);
		return m ? { year: +m[1], month: +m[2], day: +m[3] } : null;
	});
	const instant = $derived(day ? zonedToUtc(refZone, { ...day, hour: refHour, minute: refMinute }) : null);
	const hours = $derived(day ? Array.from({ length: 24 }, (_, h) => zonedToUtc(refZone, { ...day, hour: h, minute: 0 })) : []);

	const time = $derived(`${pad(refHour)}:${pad(refMinute)}`);
	function setTime(v: string) {
		const m = /^(\d{2}):(\d{2})/.exec(v);
		if (m) {
			refHour = +m[1];
			refMinute = +m[2];
		}
	}

	const shortName = (zone: string, ms: number) =>
		new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
			.formatToParts(ms)
			.find((p) => p.type === 'timeZoneName')?.value ?? '';
	const city = (z: string) => (z === 'UTC' ? 'UTC' : z.split('/').at(-1)!.replace(/_/g, ' '));
	const region = (z: string) => (z.includes('/') ? z.split('/').slice(0, -1).join(' / ').replace(/_/g, ' ') : 'Universal');

	const rows = $derived.by(() => {
		if (instant === null || !day) return [];
		const refDay = Date.UTC(day.year, day.month - 1, day.day);
		return zones.map((z) => {
			const p = zonedParts(z, instant);
			const dayDiff = Math.round((Date.UTC(p.year, p.month - 1, p.day) - refDay) / 864e5);
			return {
				zone: z,
				time: `${pad(p.hour)}:${pad(p.minute)}`,
				date: new Intl.DateTimeFormat('en-GB', { timeZone: z, weekday: 'short', day: 'numeric', month: 'short' }).format(instant),
				dayDiff,
				offset: formatOffset(zoneOffsetMinutes(z, instant)),
				abbr: shortName(z, instant),
				cells: hours.map((ms) => {
					const q = zonedParts(z, ms);
					return { hour: q.hour, minute: q.minute };
				})
			};
		});
	});

	function add(zone: string) {
		if (known.has(zone) && !zones.includes(zone)) zones = [...zones, zone];
		adding = '';
	}
	const addable = $derived([...known].filter((z) => !zones.includes(z)).map((z) => ({ value: z, label: z.replaceAll('_', ' ') })));
	const move = (i: number, d: number) => {
		const j = i + d;
		if (j < 0 || j >= zones.length) return;
		const next = [...zones];
		[next[i], next[j]] = [next[j], next[i]];
		zones = next;
	};
	const kind = (h: number) => (h >= 9 && h < 17 ? 'work' : h >= 7 && h < 22 ? 'day' : 'night');
</script>

<section class="card ref" aria-labelledby="tz-ref">
	<div class="card-head">
		<h2 class="card-title" id="tz-ref">Pick a moment</h2>
		<div class="card-actions"><button type="button" class="btn" onclick={setNow}>Now</button></div>
	</div>
	<div class="card-body">
		<div class="fields">
			<div class="field">
				<label class="field-label" for="tz-date">Date</label>
				<input id="tz-date" class="input" type="date" bind:value={refDate} />
			</div>
			<div class="field">
				<label class="field-label" for="tz-time">Time</label>
				<input id="tz-time" class="input" type="time" value={time} onchange={(e) => setTime(e.currentTarget.value)} />
			</div>
			<ZoneSelect id="tz-zone" label="In" bind:value={refZone} />
		</div>
	</div>
</section>

<section class="card list" aria-label="Time zones">
	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th class="name-col">Zone</th>
					<th class="time-col">Time</th>
					<th class="hours-head" colspan="24">
						<span>Hours of {day ? `${day.day}/${day.month}` : 'the day'} in {city(refZone)}. Click an hour to pick it.</span>
					</th>
					<th><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r, i (r.zone)}
					<tr>
						<td class="name-col">
							<strong>{city(r.zone)}</strong>
							<span class="meta">{region(r.zone)} · UTC{r.offset}{r.abbr && !r.abbr.startsWith('GMT') ? ` · ${r.abbr}` : ''}</span>
						</td>
						<td class="time-col">
							<span class="big">{r.time}</span>
							<span class="meta">{r.date}{r.dayDiff ? ` (${r.dayDiff > 0 ? '+' : '−'}${Math.abs(r.dayDiff)}d)` : ''}</span>
						</td>
						{#each r.cells as c, h (h)}
							<td class="cell-td">
								<button
									type="button"
									class="cell {kind(c.hour)}"
									class:sel={h === refHour}
									onclick={() => ((refHour = h), (refMinute = 0))}
									title="{pad(c.hour)}:{pad(c.minute)} in {city(r.zone)}"
								>
									{c.minute ? `${c.hour}½` : c.hour}
								</button>
							</td>
						{/each}
						<td class="acts">
							<button type="button" class="btn quiet sm" onclick={() => move(i, -1)} disabled={i === 0} aria-label="Move {city(r.zone)} up">↑</button>
							<button type="button" class="btn quiet sm" onclick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move {city(r.zone)} down">↓</button>
							<button type="button" class="btn quiet sm" onclick={() => (zones = zones.filter((z) => z !== r.zone))} aria-label="Remove {city(r.zone)}">✕</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="add">
		<Dropdown
			variant="field"
			label="Add a time zone"
			text="Add a zone, e.g. Asia/Jakarta or Europe/Paris"
			placeholder="Search a city or zone"
			searchable
			bind:value={adding}
			onchange={add}
			options={addable}
		/>
	</div>
</section>

<div class="legend" aria-hidden="true">
	<span><i class="cell work"></i> 09–17, working hours</span>
	<span><i class="cell day"></i> 07–22</span>
	<span><i class="cell night"></i> Night</span>
</div>

<div class="notes">
	<p>
		Each row shows the moment you picked as a clock in that zone reads it, and the hour strip lines up the whole day so
		you can find a time that is inside working hours everywhere. Daylight saving comes from your browser’s time zone
		database, so a date in July shows New York at UTC−4 and a date in January at UTC−5.
	</p>
	<p>
		Zones are named by the IANA database (<code>Region/City</code>) instead of abbreviations, because abbreviations are
		ambiguous: CST is China, Cuba and US Central time. Your list of zones is saved in this browser.
	</p>
</div>

<style>
	h2 {
		margin: 0;
	}
	.fields {
		align-items: flex-end;
	}
	.list {
		margin-top: 24px;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th {
		padding: 12px 6px;
		font-size: 12.5px;
		font-weight: 500;
		color: var(--faint);
		text-align: left;
		white-space: nowrap;
	}
	td {
		padding: 10px 2px;
		border-top: 1px solid var(--line);
		vertical-align: middle;
	}
	.name-col {
		padding-left: 24px;
		min-width: 150px;
	}
	.name-col .meta {
		white-space: normal;
	}
	.name-col strong,
	.time-col .big {
		display: block;
	}
	.time-col {
		padding-right: 14px;
		min-width: 96px;
	}
	.big {
		font-size: 22px;
		font-variant-numeric: tabular-nums;
	}
	.meta {
		display: block;
		font-size: 12.5px;
		color: var(--faint);
		white-space: nowrap;
	}
	.cell-td {
		padding: 10px 1px;
	}
	.cell {
		display: block;
		width: 22px;
		height: 34px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		font: inherit;
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.cell.work {
		background: var(--t-time);
		color: var(--i-time);
	}
	.cell.day {
		background: var(--well);
		color: var(--muted);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.cell.night {
		background: var(--hover);
		color: var(--faint);
	}
	.cell.sel {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
		font-weight: 700;
	}
	.acts {
		padding-right: 12px;
		padding-left: 12px;
		white-space: nowrap;
	}
	.sm {
		padding: 0 8px;
	}
	.add {
		display: flex;
		gap: 8px;
		padding: 16px 24px;
		border-top: 1px solid var(--line);
	}
	.add :global(.dropdown) {
		max-width: 420px;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 22px;
		margin-top: 14px;
		font-size: 13px;
		color: var(--muted);
	}
	.legend span {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.legend .cell {
		width: 16px;
		height: 16px;
		cursor: default;
	}
</style>
