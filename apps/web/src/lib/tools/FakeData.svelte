<script lang="ts">
	import { cryptoRng, fakeFields, fakeRows, rowsToCsv, rowsToSql, seededRng, seedFrom, type FakeField } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	type Format = 'json' | 'csv' | 'tsv' | 'sql';

	const all = Object.keys(fakeFields) as FakeField[];
	let chosen = $state<Record<string, boolean>>(
		Object.fromEntries(all.map((f) => [f, ['id', 'fullName', 'email', 'phone', 'city', 'country'].includes(f)]))
	);
	let count = $state(10);
	let format = $state<Format>('json');
	let table = $state('people');
	let seed = $state('');
	let roll = $state(0);
	let output = $state('');

	const fields = $derived(all.filter((f) => chosen[f]));
	const n = $derived(Math.max(1, Math.min(1000, Math.floor(Number(count)) || 1)));

	$effect(() => {
		void roll;
		const rng = seed.trim() ? seededRng(seedFrom(seed.trim())) : cryptoRng;
		const rows = fakeRows(fields, n, rng);
		output =
			fields.length === 0
				? ''
				: format === 'json'
					? JSON.stringify(rows, null, 2)
					: format === 'sql'
						? rowsToSql(rows, fields, table)
						: rowsToCsv(rows, fields, format === 'tsv' ? '\t' : ',');
	});

	const ext = { json: 'json', csv: 'csv', tsv: 'tsv', sql: 'sql' };
	const mime = { json: 'application/json', csv: 'text/csv', tsv: 'text/tab-separated-values', sql: 'application/sql' };
	const setAll = (on: boolean) => (chosen = Object.fromEntries(all.map((f) => [f, on])));
</script>

<div class="card opts">
	<div class="card-head">
		<h2 class="card-title">Fields</h2>
		<span class="hint">{fields.length} of {all.length}</span>
		<div class="card-actions">
			<button type="button" class="btn quiet" onclick={() => setAll(true)}>All</button>
			<button type="button" class="btn quiet" onclick={() => setAll(false)}>None</button>
		</div>
	</div>
	<div class="card-body">
		<div class="grid">
			{#each all as f (f)}
				<label class="check"><input type="checkbox" bind:checked={chosen[f]} /> {fakeFields[f].label}</label>
			{/each}
		</div>
		<div class="fields row2">
			<div class="field">
				<label class="field-label" for="fake-count">Rows</label>
				<input id="fake-count" class="input num" type="number" min="1" max="1000" bind:value={count} />
			</div>
			<div class="field">
				<span class="field-label">Format</span>
				<Segmented
					label="Format"
					bind:value={format}
					options={[
						{ value: 'json', label: 'JSON' },
						{ value: 'csv', label: 'CSV' },
						{ value: 'tsv', label: 'TSV' },
						{ value: 'sql', label: 'SQL' }
					]}
				/>
			</div>
			{#if format === 'sql'}
				<div class="field">
					<label class="field-label" for="fake-table">Table</label>
					<input id="fake-table" class="input is-data" bind:value={table} spellcheck="false" />
				</div>
			{/if}
			<div class="field">
				<label class="field-label" for="fake-seed">Seed</label>
				<input id="fake-seed" class="input is-data" bind:value={seed} placeholder="Random each time" spellcheck="false" autocomplete="off" />
			</div>
		</div>
	</div>
</div>

<OutputCard
	id="fake-out"
	lang={format === 'json' ? 'json' : format === 'sql' ? 'sql' : undefined}
	title="Data"
	value={output}
	filename="fake-data.{ext[format]}"
	mime={mime[format]}
	hint="{n.toLocaleString()} {n === 1 ? 'row' : 'rows'}"
	placeholder="Pick at least one field"
	rows={18}
>
	{#snippet actions()}
		<button type="button" class="btn quiet" onclick={() => roll++} disabled={!!seed.trim()} title={seed.trim() ? 'Clear the seed to get new rows' : ''}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
			New rows
		</button>
	{/snippet}
</OutputCard>

<div class="notes">
	<p>
		Nothing here can reach a real person. E-mail addresses use <code>example.com</code>, <code>.net</code> and
		<code>.org</code>, which are reserved for documentation; phone numbers are in the fictional 555-0100 to 555-0199
		block; IP addresses come from the ranges set aside for examples (<code>192.0.2.0/24</code>,
		<code>198.51.100.0/24</code>, <code>203.0.113.0/24</code>, <code>2001:db8::/32</code>). Card numbers pass a Luhn check
		but belong to no account.
	</p>
	<p>
		Name, e-mail, username and city are picked together for each row, so a row reads like one person. Set a seed (a
		number or any word) when a test needs the same data every run.
	</p>
</div>

<style>
	.opts {
		margin-bottom: 20px;
	}
	h2 {
		margin: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 10px 20px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 14px;
		cursor: pointer;
	}
	.check input {
		width: 16px;
		height: 16px;
		accent-color: var(--accent);
	}
	.row2 {
		margin-top: 22px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
		align-items: flex-end;
	}
	.num {
		width: 110px;
	}
</style>
