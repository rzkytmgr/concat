<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { guessAlign, parseTable, toMarkdownTable, type Align } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';

	let input = $state('');
	let header = $state(true);
	let pretty = $state(true);
	let chosen = $state<Record<number, Align>>({});

	const parsed = $derived(input.trim() ? parseTable(input) : null);
	const cols = $derived(parsed ? Math.max(0, ...parsed.rows.map((r) => r.length)) : 0);
	const guessed = $derived(parsed ? (parsed.align ?? guessAlign(parsed.rows)) : []);
	const align = $derived(Array.from({ length: cols }, (_, i) => chosen[i] ?? guessed[i] ?? 'none'));
	const output = $derived(parsed ? toMarkdownTable(parsed.rows, { align, pretty, header }) : '');

	const headRow = $derived(parsed ? (header ? parsed.rows[0] : Array.from({ length: cols }, (_, i) => `Column ${i + 1}`)) : []);
	const bodyRows = $derived(parsed ? (header ? parsed.rows.slice(1) : parsed.rows) : []);

	const sourceName = { markdown: 'Markdown table', tsv: 'tab-separated', csv: 'comma-separated', semicolon: 'semicolon-separated', pipe: 'pipe-separated' };
	const textAlign = (a: Align) => (a === 'none' ? 'left' : a);

	$effect(() => {
		void cols;
		chosen = {};
	});
</script>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="md-in">Data</label>
			{#if parsed}<span class="hint">Read as {sourceName[parsed.source]}, {parsed.rows.length} rows × {cols} columns</span>{/if}
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea
			id="md-in"
			class="editor is-data"
			bind:value={input}
			spellcheck="false"
			placeholder={'Paste cells from a spreadsheet, CSV, or a messy Markdown table\n\nName,Role,Commits\nAda,Engineer,412\nLin,Designer,38'}
		></textarea>
	</div>
	<OutputCard id="md-out" lang="markdown" title="Markdown" value={output} filename="table.md" mime="text/markdown" rows={12} placeholder="The table appears here" />
</div>

{#if parsed && cols > 0}
	<section class="card preview" aria-labelledby="md-prev">
		<div class="card-head">
			<h2 class="card-title" id="md-prev">Preview</h2>
			<label class="switch"><input type="checkbox" bind:checked={header} /> First row is the header</label>
			<label class="switch"><input type="checkbox" bind:checked={pretty} /> Line up columns</label>
		</div>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						{#each headRow as cell, i (i)}<th style:text-align={textAlign(align[i])}>{cell}</th>{/each}
					</tr>
					<tr class="aligns">
						{#each align as a, i (i)}
							<td>
								<Dropdown
									label="Alignment of column {i + 1}"
									align="start"
									value={a}
									onchange={(v) => (chosen[i] = v)}
									options={[
										{ value: 'none' as Align, label: 'Default' },
										{ value: 'left' as Align, label: 'Left' },
										{ value: 'center' as Align, label: 'Center' },
										{ value: 'right' as Align, label: 'Right' }
									]}
								/>
							</td>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each bodyRows.slice(0, 50) as row, r (r)}
						<tr>
							{#each Array.from({ length: cols }, (_, i) => i) as i (i)}<td style:text-align={textAlign(align[i])}>{row[i] ?? ''}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if bodyRows.length > 50}<p class="more">First 50 of {bodyRows.length} rows shown.</p>{/if}
	</section>
{/if}

<div class="notes">
	<p>
		Copying cells from Excel, Numbers or Google Sheets gives tab-separated text, which is detected automatically, as are
		commas, semicolons and quoted CSV fields. Columns where every value is a number are right-aligned unless you pick
		otherwise. A <code>|</code> inside a cell is escaped as <code>\|</code> and line breaks become <code>&lt;br&gt;</code>,
		since a Markdown table row has to stay on one line.
	</p>
</div>

<style>
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > :global(.card) {
		display: flex;
		flex-direction: column;
	}
	.io :global(.editor) {
		flex: 1;
		min-height: 300px;
	}
	.preview {
		margin-top: 24px;
	}
	h2 {
		margin: 0;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14.5px;
	}
	th,
	td {
		padding: 10px 16px;
		border-bottom: 1px solid var(--line);
		white-space: nowrap;
	}
	th {
		font-weight: 600;
	}
	.aligns td {
		padding: 6px 12px 10px;
	}
	th:first-child,
	td:first-child {
		padding-left: 24px;
	}
	tbody tr:last-child td {
		border-bottom: 0;
	}
	.more {
		margin: 0;
		padding: 12px 24px;
		font-size: 13px;
		color: var(--faint);
		border-top: 1px solid var(--line);
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
