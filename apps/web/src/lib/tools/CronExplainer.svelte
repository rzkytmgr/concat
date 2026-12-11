<script lang="ts">
	import { describeCron, nextCronRuns, parseCron, type CronField } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';

	let input = $state('*/15 9-17 * * 1-5');
	let zone = $state<'local' | 'utc'>('local');
	let now = $state(Date.now());

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(t);
	});

	const parsed = $derived.by(() => {
		if (!input.trim()) return null;
		try {
			return { ok: true as const, cron: parseCron(input) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	});
	const cron = $derived(parsed?.ok ? parsed.cron : null);
	const text = $derived(cron ? describeCron(cron) : '');
	const runs = $derived(cron ? nextCronRuns(cron, new Date(now), 10, zone === 'utc') : []);

	const localZone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'local time';
	const fmt = (d: Date) =>
		d.toLocaleString(undefined, {
			weekday: 'short',
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			second: cron?.seconds ? '2-digit' : undefined,
			timeZone: zone === 'utc' ? 'UTC' : undefined
		});

	const fields = $derived.by(() => {
		if (!cron) return [];
		const list: [string, CronField, string][] = [];
		if (cron.seconds) list.push(['Second', cron.seconds, '0–59']);
		list.push(['Minute', cron.minute, '0–59'], ['Hour', cron.hour, '0–23'], ['Day of month', cron.dom, '1–31'], ['Month', cron.month, '1–12 or JAN–DEC'], ['Day of week', cron.dow, '0–7 or SUN–SAT']);
		return list;
	});
	const valuesOf = (f: CronField, label: string) => {
		if (f.star && f.items[0]?.step === 1) return 'any';
		const v = [...f.values].sort((a, b) => a - b);
		const names = label === 'Month' ? ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : label === 'Day of week' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : null;
		const shown = v.map((n) => (names ? names[n] : String(n)));
		return shown.length > 12 ? `${shown.slice(0, 12).join(', ')} … (${shown.length} values)` : shown.join(', ');
	};

	function until(ms: number): string {
		const min = Math.round((ms - now) / 60000);
		if (min < 1) return 'in under a minute';
		if (min < 60) return `in ${min} min`;
		const h = Math.floor(min / 60);
		if (h < 48) return `in ${h} h${min % 60 ? ` ${min % 60} min` : ''}`;
		return `in ${Math.floor(h / 24)} days`;
	}

	const EXAMPLES: [string, string][] = [
		['*/5 * * * *', 'every 5 minutes'],
		['0 * * * *', 'hourly'],
		['30 2 * * *', 'nightly'],
		['0 9 * * 1-5', 'weekdays at 9'],
		['0 0 1 * *', 'monthly'],
		['0 0 * * 0', 'Sundays'],
		['@daily', 'shortcut']
	];
</script>

<section class="card">
	<div class="card-head">
		<label class="card-title" for="cron-in">Cron expression</label>
		{#if cron}<div class="card-actions"><CopyButton value={input.trim()} label="Copy expression" /></div>{/if}
	</div>
	<div class="body">
		<input
			id="cron-in"
			class="input is-data big"
			bind:value={input}
			placeholder="*/15 9-17 * * 1-5"
			spellcheck="false"
			autocomplete="off"
			autocapitalize="off"
			aria-invalid={parsed ? !parsed.ok : false}
			aria-describedby="cron-text"
		/>
		<div class="examples">
			{#each EXAMPLES as [ex, label] (ex)}
				<button type="button" class="chip" onclick={() => (input = ex)} title={label}><code>{ex}</code></button>
			{/each}
		</div>
	</div>
</section>

{#if parsed && !parsed.ok}
	<p class="notice is-error top" role="alert">
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
		{parsed.error}
	</p>
{/if}

{#if cron}
	<p class="says" id="cron-text" aria-live="polite">“{text}”</p>

	<div class="grid">
		<section class="card" aria-labelledby="cron-next">
			<div class="card-head">
				<h2 class="card-title" id="cron-next">Next runs</h2>
				<Segmented
					label="Time zone"
					size="sm"
					bind:value={zone}
					options={[
						{ value: 'local', label: 'Local' },
						{ value: 'utc', label: 'UTC' }
					]}
				/>
				<span class="hint">{zone === 'utc' ? 'UTC' : localZone}</span>
			</div>
			{#if runs.length}
				<ol class="runs">
					{#each runs as r (r.getTime())}
						<li><span class="when">{fmt(r)}</span><span class="rel">{until(r.getTime())}</span></li>
					{/each}
				</ol>
			{:else}
				<p class="empty">This schedule never runs, for example a 30th of February.</p>
			{/if}
		</section>

		<section class="card" aria-labelledby="cron-fields">
			<div class="card-head"><h2 class="card-title" id="cron-fields">Fields</h2></div>
			<table>
				<tbody>
					{#each fields as [label, f, range] (label)}
						<tr>
							<th>{label}<span class="range">{range}</span></th>
							<td><code>{f.raw}</code></td>
							<td class="vals">{valuesOf(f, label)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	</div>
{/if}

<div class="notes">
	<p>
		Five fields, separated by spaces: minute, hour, day of month, month and day of week. Each can be <code>*</code>, a
		number, a range like <code>1-5</code>, a list like <code>1,15</code>, or a step like <code>*/10</code>. Months and
		weekdays also take three-letter names, and Sunday is both <code>0</code> and <code>7</code>. A six-field expression is
		read with seconds first, as in some job schedulers.
	</p>
	<p>
		When both the day of month and the day of week are set, standard cron runs on days that match <em>either</em> one, not
		both: <code>0 0 13 * 5</code> runs on every 13th and on every Friday. Run times assume the server uses the time zone you
		pick here; most servers and GitHub Actions use UTC. The Quartz extras <code>L</code>, <code>W</code> and <code>#</code>
		aren’t supported.
	</p>
</div>

<style>
	.body {
		padding: 18px 24px 20px;
	}
	.big {
		height: 50px;
		font-size: 20px;
		letter-spacing: 0.04em;
	}
	.examples {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 14px;
	}
	.chip {
		padding: 3px 10px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--muted);
		cursor: pointer;
	}
	.chip:hover {
		color: var(--text);
		border-color: var(--faint);
	}
	.chip code {
		font-size: 12.5px;
		background: none;
	}
	.top {
		margin-top: 16px;
	}
	.says {
		margin: 24px 0 0;
		font-size: 22px;
		line-height: 1.4;
		font-weight: 500;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.runs {
		margin: 0;
		padding: 6px 0;
		list-style: none;
	}
	.runs li {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 7px 24px;
		font-size: 14px;
	}
	.runs li + li {
		border-top: 1px solid var(--line);
	}
	.when {
		font-variant-numeric: tabular-nums;
	}
	.rel {
		color: var(--faint);
		white-space: nowrap;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	th,
	td {
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	tr:last-child th,
	tr:last-child td {
		border-bottom: 0;
	}
	th {
		width: 1%;
		padding-left: 24px;
		white-space: nowrap;
		font-weight: 500;
	}
	.range {
		display: block;
		font-size: 12px;
		font-weight: 400;
		color: var(--faint);
	}
	.vals {
		padding-right: 24px;
		color: var(--muted);
	}
	@media (max-width: 1000px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
