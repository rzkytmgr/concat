<script lang="ts">
	import { convertUnit, formatNumber, unitCategories } from '@concat/core';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';

	const DEFAULTS: Record<string, [string, string]> = {
		length: ['km', 'mi'],
		mass: ['kg', 'lb'],
		temperature: ['c', 'f'],
		data: ['GB', 'GiB'],
		speed: ['kmh', 'mph'],
		time: ['h', 'min'],
		area: ['m2', 'ft2'],
		volume: ['l', 'gal'],
		pressure: ['bar', 'psi'],
		energy: ['kcal', 'kj']
	};

	let categoryId = $state('length');
	let amount = $state('1');
	let fromId = $state('km');
	let toId = $state('mi');

	const category = $derived(unitCategories.find((c) => c.id === categoryId)!);
	const options = $derived(category.units.map((u) => ({ value: u.id, label: `${u.name} (${u.symbol})` })));

	function pick(id: string) {
		categoryId = id;
		[fromId, toId] = DEFAULTS[id];
	}

	const value = $derived(Number(amount.replace(/[,_\s]/g, '')));
	const valid = $derived(amount.trim() !== '' && Number.isFinite(value));
	const from = $derived(category.units.find((u) => u.id === fromId) ?? category.units[0]);
	const to = $derived(category.units.find((u) => u.id === toId) ?? category.units[1]);
	const result = $derived(valid ? convertUnit(value, from, to) : NaN);
	const all = $derived(valid ? category.units.map((u) => ({ u, v: convertUnit(value, from, u) })) : []);
	const plain = (n: number) => (Number.isFinite(n) ? String(Number(n.toPrecision(12))) : '');
</script>

<div class="cats" role="radiogroup" aria-label="Quantity">
	{#each unitCategories as c (c.id)}
		<button type="button" role="radio" aria-checked={c.id === categoryId} class:on={c.id === categoryId} onclick={() => pick(c.id)}>{c.name}</button>
	{/each}
</div>

<section class="card conv">
	<div class="side">
		<label class="field-label" for="uc-amount">From</label>
		<input id="uc-amount" class="input big" bind:value={amount} inputmode="decimal" autocomplete="off" aria-invalid={!valid && amount.trim() !== ''} />
		<Dropdown label="From unit" variant="field" bind:value={fromId} {options} />
	</div>
	<button type="button" class="btn swap" onclick={() => ([fromId, toId] = [toId, fromId])} title="Swap units" aria-label="Swap units">
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
	</button>
	<div class="side">
		<span class="field-label">To</span>
		<div class="out" aria-live="polite">
			<output>{valid ? formatNumber(result) : '—'}</output>
			{#if valid}<CopyButton value={plain(result)} label="Copy result" compact />{/if}
		</div>
		<Dropdown label="To unit" variant="field" bind:value={toId} {options} />
	</div>
</section>

{#if valid}
	<p class="sentence">{formatNumber(value)} {from.symbol} = {formatNumber(result)} {to.symbol}</p>

	<section class="card" aria-labelledby="uc-all">
		<div class="card-head"><h2 class="card-title" id="uc-all">{formatNumber(value)} {from.symbol} in every {category.name.toLowerCase()} unit</h2></div>
		<table>
			<tbody>
				{#each all as { u, v } (u.id)}
					<tr class:cur={u.id === fromId}>
						<th>{u.name}</th>
						<td class="v">{formatNumber(v)} <span class="sym">{u.symbol}</span></td>
						<td class="c"><CopyButton value={plain(v)} label="Copy {u.name}" compact /></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}

<div class="notes">
	<p>
		Every conversion goes through one base unit per quantity (meters, kilograms, kelvin, bytes and so on) using the exact
		defined factors, for example 1 inch = 25.4 mm and 1 pound = 0.45359237 kg. Results are rounded to ten significant
		digits for display; the copy buttons give twelve.
	</p>
	<p>
		Data sizes come in two families: kB, MB and GB are powers of 1000, as disk makers and network speeds use them, while
		KiB, MiB and GiB are powers of 1024, which is what most operating systems mean by “GB”. Gallons, cups and fluid ounces
		are US measures unless they say imperial. A year here is 365.25 days.
	</p>
</div>

<style>
	.cats {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 20px;
	}
	.cats button {
		padding: 6px 14px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-size: 13.5px;
		color: var(--muted);
		cursor: pointer;
	}
	.cats button:hover {
		color: var(--text);
	}
	.cats button.on {
		border-color: var(--text);
		background: var(--text);
		color: var(--canvas);
	}
	.conv {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: 16px;
		align-items: center;
		padding: 22px 24px;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.side .field-label {
		margin: 0;
	}
	.big {
		height: 52px;
		font-size: 22px;
		font-variant-numeric: tabular-nums;
	}
	.out {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		height: 52px;
		padding: 0 6px 0 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}
	output {
		font-size: 22px;
		font-variant-numeric: tabular-nums;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.swap {
		width: 36px;
		padding: 0;
		margin-top: 22px;
	}
	.sentence {
		margin: 20px 0;
		font-size: 15px;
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
	}
	tr:last-child th,
	tr:last-child td {
		border-bottom: 0;
	}
	th {
		padding-left: 24px;
		font-weight: 500;
		color: var(--muted);
		width: 40%;
	}
	tr.cur th,
	tr.cur td {
		background: var(--well);
	}
	.v {
		font-variant-numeric: tabular-nums;
	}
	.sym {
		color: var(--faint);
	}
	.c {
		width: 1%;
		padding-right: 16px;
	}
	@media (max-width: 760px) {
		.conv {
			grid-template-columns: 1fr;
		}
		.swap {
			justify-self: center;
			margin: 0;
			transform: rotate(90deg);
		}
	}
</style>
