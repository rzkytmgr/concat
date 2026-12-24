<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { guessAlign, parseTable, toMarkdownTable, type Align } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let input = $state('');
	let header = $state(true);
	let pretty = $state(true);
	let chosen = $state<Record<number, Align>>({});
	let view = $state<'markdown' | 'preview'>('markdown');
	const PREVIEW_ROWS = 200;

	const parsed = $derived(input.trim() ? parseTable(input) : null);
	const cols = $derived(parsed ? Math.max(0, ...parsed.rows.map((r) => r.length)) : 0);
	const guessed = $derived(parsed ? (parsed.align ?? guessAlign(parsed.rows)) : []);
	const align = $derived(Array.from({ length: cols }, (_, i) => chosen[i] ?? guessed[i] ?? 'none'));
	const output = $derived(parsed ? toMarkdownTable(parsed.rows, { align, pretty, header }) : '');

	const headRow = $derived(parsed ? (header ? parsed.rows[0] : Array.from({ length: cols }, (_, i) => `Column ${i + 1}`)) : []);
	const bodyRows = $derived(parsed ? (header ? parsed.rows.slice(1) : parsed.rows) : []);

	const sourceName = { markdown: 'Markdown table', tsv: 'tab-separated', csv: 'comma-separated', semicolon: 'semicolon-separated', pipe: 'pipe-separated' };
	const textAlign = (a: Align) => (a === 'none' ? 'left' : a);

	// Cells copied from a spreadsheet arrive tab-separated, like this.
	const SAMPLE = [
		'Tool\tCategory\tOpens\tShare',
		'JSON formatter\tWeb & data\t1280\t31%',
		'Base64\tEncoding\t2310\t24%',
		'SQL formatter\tWeb & data\t642\t12%',
		'Regex tester\tWeb & data\t518\t9%',
		'Text diff\tText\t407\t7%'
	].join('\n');

	$effect(() => {
		void cols;
		chosen = {};
	});
</script>

<Workspace
	id="mdt"
	name="Markdown table"
	bind:input
	result={{ output, error: '' }}
	inputLabel="Data"
	outputLabel="Output"
	outputLang="markdown"
	accept=".csv,.tsv,.txt,.md,text/csv,text/plain,text/markdown"
	ext="md"
	mime="text/markdown"
	saveName={(base) => `${base}.md`}
	sample={SAMPLE}
	okLabel={parsed ? `${bodyRows.length.toLocaleString()} ${bodyRows.length === 1 ? 'row' : 'rows'} × ${cols} ${cols === 1 ? 'column' : 'columns'}` : 'Done'}
	placeholder={'Paste cells from a spreadsheet, CSV, or a messy Markdown table\n\nName,Role,Commits\nAda,Engineer,412\nLin,Designer,38'}
	outputPlaceholder="The Markdown table appears here as you type"
	outputBody={view === 'preview' ? previewBody : undefined}
>
	{#snippet options()}
		<label class="switch"><input type="checkbox" bind:checked={header} /> Header row</label>
		<label class="switch" title="Pad cells so the columns line up in the Markdown source"><input type="checkbox" bind:checked={pretty} /> Line up columns</label>
	{/snippet}

	{#snippet inputTools()}
		{#if parsed}<span class="read push">Read as {sourceName[parsed.source]}</span>{/if}
	{/snippet}

	{#snippet outputTools({ useOutput })}
		<Segmented
			label="Show"
			size="sm"
			bind:value={view}
			options={[
				{ value: 'markdown', label: 'Markdown' },
				{ value: 'preview', label: 'Preview' }
			]}
		/>
		{#if view === 'preview'}
			<span class="read push">Set each column’s alignment in the preview</span>
		{:else}
			<button type="button" class="link push" onclick={useOutput} disabled={!output || output === input} title="Replace the input with this table, e.g. to tidy it again">Use as input</button>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Copying cells from Excel, Numbers or Google Sheets gives tab-separated text, which is detected automatically, as are
		commas, semicolons and quoted CSV fields. Columns where every value is a number are right-aligned unless you pick
		otherwise. A <code>|</code> inside a cell is escaped as <code>\|</code> and line breaks become <code>&lt;br&gt;</code>,
		since a Markdown table row has to stay on one line.
	</p>
	{/snippet}
</Workspace>

{#snippet previewBody()}
	<div class="preview" role="region" aria-label="Table preview">
		{#if parsed && cols > 0}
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
						{#each bodyRows.slice(0, PREVIEW_ROWS) as row, r (r)}
							<tr>
								{#each Array.from({ length: cols }, (_, i) => i) as i (i)}<td style:text-align={textAlign(align[i])}>{row[i] ?? ''}</td>{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if bodyRows.length > PREVIEW_ROWS}<p class="more">First {PREVIEW_ROWS} of {bodyRows.length.toLocaleString()} rows shown.</p>{/if}
		{:else}
			<p class="empty">The table appears here once there is data on the left.</p>
		{/if}
	</div>
{/snippet}

<style>
	.preview {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.read {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--faint);
	}
	.push {
		margin-left: auto;
	}
	.empty {
		margin: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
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
		padding-left: 20px;
	}
	.more {
		margin: 0;
		padding: 12px 20px;
		font-size: 13px;
		color: var(--faint);
	}
</style>
