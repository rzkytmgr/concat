<script lang="ts">
	import { cryptoRng, fakeFields, fakeRows, rowsToCsv, rowsToSql, seededRng, seedFrom, type FakeField } from '@concat/core';
	import LineEditor from '#lib/components/LineEditor.svelte';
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

	let wrap = $state(false);
	let copied = $state(false);
	let editor = $state<ReturnType<typeof LineEditor>>();
	const lang = $derived(format === 'json' ? 'json' : format === 'sql' ? 'sql' : 'plain');
	const fileName = $derived(`${format === 'sql' && table.trim() ? table.trim() : 'fake-data'}.${ext[format]}`);

	function save() {
		if (!output) return;
		const url = URL.createObjectURL(new Blob([output], { type: mime[format] }));
		const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
		a.click();
		URL.revokeObjectURL(url);
	}
	async function copy() {
		if (!output) return;
		try {
			await navigator.clipboard.writeText(output);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function onkeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
			e.preventDefault();
			save();
		}
	}

	const bytes = $derived(new TextEncoder().encode(output).length);
	const size = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`);
	const lines = $derived(output ? output.split('\n').length : 0);
</script>

<svelte:window {onkeydown} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="Fake data">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => roll++} disabled={!!seed.trim() || !fields.length} title={seed.trim() ? 'Clear the seed to get new rows' : 'Generate new rows'}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
				New rows
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={save} disabled={!output} title="Download {fileName} (Ctrl+S)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save
			</button>
			<button type="button" class="ws-mb" onclick={copy} disabled={!output} title="Copy the data">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => editor?.openFind()} disabled={!output} title="Find in the data (Ctrl+F in the editor)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				Find
			</button>
		</div>
		<div class="ws-group ws-options">
			<span class="opt-label" aria-hidden="true">Format</span>
			<Segmented
				label="Format"
				size="sm"
				bind:value={format}
				options={[
					{ value: 'json', label: 'JSON' },
					{ value: 'csv', label: 'CSV' },
					{ value: 'tsv', label: 'TSV' },
					{ value: 'sql', label: 'SQL' }
				]}
			/>
			<label class="opt-label" for="fake-count">Rows</label>
			<input id="fake-count" class="small num" type="number" min="1" max="1000" bind:value={count} />
			<label class="switch"><input type="checkbox" bind:checked={wrap} /> Wrap lines</label>
		</div>
	</div>

	<div class="body">
		<aside class="side" aria-label="Fields and options">
			<div class="side-head">
				<h2>Fields</h2>
				<span class="hint">{fields.length} of {all.length}</span>
				<button type="button" class="link push" onclick={() => setAll(true)}>All</button>
				<button type="button" class="link" onclick={() => setAll(false)}>None</button>
			</div>
			<div class="list">
				{#each all as f (f)}
					<label class="check"><input type="checkbox" bind:checked={chosen[f]} /> {fakeFields[f].label}</label>
				{/each}
			</div>
			<div class="side-foot">
				{#if format === 'sql'}
					<label class="side-field">
						<span>Table</span>
						<input id="fake-table" class="small" bind:value={table} spellcheck="false" />
					</label>
				{/if}
				<label class="side-field" title="The same seed gives the same rows every time">
					<span>Seed</span>
					<input id="fake-seed" class="small" bind:value={seed} placeholder="Random each time" spellcheck="false" autocomplete="off" />
				</label>
			</div>
		</aside>

		<section class="ws-pane" aria-labelledby="fake-out-label">
			<div class="ws-pane-head">
				<span id="fake-out-label" class="ws-label">Data</span>
				<span class="ws-file">{fileName}</span>
			</div>
			<LineEditor bind:this={editor} id="fake-out" {lang} value={output} readonly {wrap} label="Generated data" placeholder="Pick at least one field" />
		</section>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={!!output}>
			<span class="ws-dot" aria-hidden="true"></span>
			{output ? `${n.toLocaleString()} ${n === 1 ? 'row' : 'rows'} · ${fields.length} ${fields.length === 1 ? 'field' : 'fields'}` : 'Pick at least one field'}
		</span>
		{#if output}<span class="ws-counts">{lines.toLocaleString()} lines · {size(bytes)}</span>{/if}
		{#if seed.trim()}<span class="ws-extra">Seed “{seed.trim()}”: the same rows every time</span>{/if}
		<span class="ws-local">Made in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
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
</div>

<style>
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.small {
		height: 30px;
		padding: 0 8px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
		font-family: var(--font-mono);
		font-size: 13px;
		color: var(--text);
	}
	.small:focus {
		outline: none;
		border-color: var(--line-strong);
	}
	.num {
		width: 80px;
	}
	/* Fields on the left, the generated data filling the rest. */
	.body {
		display: grid;
		grid-template-columns: 280px minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.side {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-right: 1px solid var(--line);
		background: var(--well);
	}
	.side-head {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: none;
		height: 36px;
		padding: 0 16px;
		border-bottom: 1px solid var(--line);
		font-size: 12.5px;
		color: var(--muted);
	}
	h2 {
		margin: 0;
		font-size: inherit;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.hint {
		color: var(--faint);
	}
	.push {
		margin-left: auto;
	}
	.link {
		padding: 2px 4px;
		border: 0;
		border-radius: 4px;
		background: none;
		font: inherit;
		color: var(--muted);
		cursor: pointer;
	}
	.link:hover {
		color: var(--text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.list {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 8px 8px 12px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 5px 8px;
		border-radius: var(--radius-sm);
		font-size: 13.5px;
		cursor: pointer;
	}
	.check:hover {
		background: var(--hover-soft);
	}
	.check input {
		width: 15px;
		height: 15px;
		accent-color: var(--accent);
	}
	.side-foot {
		display: flex;
		flex-direction: column;
		gap: 8px;
		flex: none;
		padding: 12px 16px;
		border-top: 1px solid var(--line);
	}
	.side-field {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.side {
			max-height: 40%;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}
	}
</style>
