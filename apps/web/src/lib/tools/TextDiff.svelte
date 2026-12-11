<script lang="ts">
	import { diffText, unifiedDiff, type DiffMode, type DiffPart, type DiffRow } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import { download } from '#lib/download.js';

	let left = $state('');
	let right = $state('');
	let mode = $state<DiffMode>('line');
	let view = $state<'split' | 'inline'>('split');
	let ignoreCase = $state(false);
	let ignoreWhitespace = $state(false);
	let expanded = $state<Record<number, boolean>>({});

	const ready = $derived(left !== '' || right !== '');
	const result = $derived(ready ? diffText(left, right, { mode, ignoreCase, ignoreWhitespace: mode === 'line' && ignoreWhitespace }) : null);
	const patch = $derived(ready && mode === 'line' ? unifiedDiff(left, right) : '');

	type Block = { kind: 'rows'; rows: DiffRow[] } | { kind: 'fold'; start: number; rows: DiffRow[] };
	const CONTEXT = 3;

	const blocks = $derived.by(() => {
		const rows = result?.rows ?? [];
		const out: Block[] = [];
		let i = 0;
		while (i < rows.length) {
			if (rows[i].kind !== 'same') {
				const start = i;
				while (i < rows.length && rows[i].kind !== 'same') i++;
				out.push({ kind: 'rows', rows: rows.slice(start, i) });
				continue;
			}
			const start = i;
			while (i < rows.length && rows[i].kind === 'same') i++;
			const run = rows.slice(start, i);
			const head = start === 0 ? 0 : CONTEXT;
			const tail = i === rows.length ? 0 : CONTEXT;
			if (run.length > head + tail + 2 && !expanded[start]) {
				if (head) out.push({ kind: 'rows', rows: run.slice(0, head) });
				out.push({ kind: 'fold', start, rows: run.slice(head, run.length - tail) });
				if (tail) out.push({ kind: 'rows', rows: run.slice(run.length - tail) });
			} else out.push({ kind: 'rows', rows: run });
		}
		return out;
	});

	$effect(() => {
		void left;
		void right;
		void mode;
		expanded = {};
	});

	function swap() {
		[left, right] = [right, left];
	}
</script>

{#snippet parts(list: DiffPart[] | undefined, text: string)}
	{#if list}{#each list as p, i (i)}{#if p.kind === 'same'}{p.text}{:else}<mark class={p.kind}>{p.text}</mark>{/if}{/each}{:else}{text}{/if}
{/snippet}

<div class="opts">
	<div class="field">
		<span class="field-label">Compare by</span>
		<Segmented
			label="Compare by"
			bind:value={mode}
			options={[
				{ value: 'line', label: 'Lines' },
				{ value: 'word', label: 'Words' },
				{ value: 'char', label: 'Characters' }
			]}
		/>
	</div>
	{#if mode === 'line'}
		<div class="field">
			<span class="field-label">View</span>
			<Segmented
				label="View"
				bind:value={view}
				options={[
					{ value: 'split', label: 'Side by side' },
					{ value: 'inline', label: 'Inline' }
				]}
			/>
		</div>
	{/if}
	<div class="switches">
		<label class="switch"><input type="checkbox" bind:checked={ignoreCase} /> Ignore case</label>
		{#if mode === 'line'}
			<label class="switch"><input type="checkbox" bind:checked={ignoreWhitespace} /> Ignore spaces</label>
		{/if}
	</div>
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="diff-a">Original</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (left = '')} disabled={!left}>Clear</button>
			</div>
		</div>
		<textarea id="diff-a" class="editor is-data" bind:value={left} spellcheck="false" placeholder="Paste the original text"></textarea>
	</div>
	<button type="button" class="btn swap" onclick={swap} title="Swap the two sides" aria-label="Swap the two sides" disabled={!ready}>
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
	</button>
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="diff-b">Changed</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (right = '')} disabled={!right}>Clear</button>
			</div>
		</div>
		<textarea id="diff-b" class="editor is-data" bind:value={right} spellcheck="false" placeholder="Paste the changed text"></textarea>
	</div>
</div>

{#if result}
	<section class="card result" aria-labelledby="diff-res">
		<div class="card-head">
			<h2 class="card-title" id="diff-res">Differences</h2>
			<span class="hint stats">
				{#if result.identical}
					No differences
				{:else}
					<span class="plus">+{result.added.toLocaleString()}</span>
					<span class="minus">−{result.removed.toLocaleString()}</span>
					{mode === 'line' ? 'lines' : 'characters'}
				{/if}
			</span>
			{#if patch && !result.identical}
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => download('changes.diff', patch, 'text/x-diff')}>
						<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
						Download patch
					</button>
					<CopyButton value={patch} label="Copy as patch" />
				</div>
			{/if}
		</div>

		{#if result.identical}
			<p class="same-note">Both sides are the same{ignoreCase || ignoreWhitespace ? ' with the current options' : ''}.</p>
		{:else if mode !== 'line'}
			<pre class="flow">{@render parts(result.parts, '')}</pre>
		{:else}
			<div class="scroll">
				<table class="grid" class:inline={view === 'inline'}>
					<tbody>
						{#each blocks as block, b (b)}
							{#if block.kind === 'fold'}
								<tr class="fold">
									<td colspan={view === 'split' ? 4 : 3}>
										<button type="button" onclick={() => (expanded[block.start] = true)}>
											Show {block.rows.length} unchanged {block.rows.length === 1 ? 'line' : 'lines'}
										</button>
									</td>
								</tr>
							{:else if view === 'split'}
								{#each block.rows as row, r (r)}
									<tr class={row.kind}>
										<td class="no">{row.left?.no ?? ''}</td>
										<td class="code l" class:empty={!row.left}>{#if row.left}{@render parts(row.left.parts, row.left.text)}{/if}</td>
										<td class="no">{row.right?.no ?? ''}</td>
										<td class="code r" class:empty={!row.right}>{#if row.right}{@render parts(row.right.parts, row.right.text)}{/if}</td>
									</tr>
								{/each}
							{:else}
								{#each block.rows as row, r (r)}
									{#if row.kind === 'same'}
										<tr class="same">
											<td class="no">{row.left?.no}</td>
											<td class="no">{row.right?.no}</td>
											<td class="code"><span class="sign"> </span>{row.right?.text}</td>
										</tr>
									{:else}
										{#if row.left}
											<tr class="del">
												<td class="no">{row.left.no}</td>
												<td class="no"></td>
												<td class="code l"><span class="sign">−</span>{@render parts(row.left.parts, row.left.text)}</td>
											</tr>
										{/if}
										{#if row.right}
											<tr class="add">
												<td class="no"></td>
												<td class="no">{row.right.no}</td>
												<td class="code r"><span class="sign">+</span>{@render parts(row.right.parts, row.right.text)}</td>
											</tr>
										{/if}
									{/if}
								{/each}
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
{/if}

<div class="notes">
	<p>
		Lines are matched with the Myers algorithm, the same idea behind <code>git diff</code>. When a line is replaced, the
		words that changed inside it are marked too, so a one-character fix in a long line is easy to spot. Long stretches of
		identical lines are folded; click to open them.
	</p>
	<p>
		“Ignore spaces” treats runs of spaces and tabs as one and ignores them at the ends of lines, which helps when only the
		indentation changed. The patch is a unified diff that <code>git apply</code> and <code>patch</code> understand. Windows
		line endings are treated the same as Unix ones.
	</p>
</div>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 16px 28px;
		margin-bottom: 20px;
	}
	.switches {
		display: flex;
		gap: 12px 24px;
		padding-bottom: 8px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: 12px;
		align-items: stretch;
	}
	.io > .card {
		display: flex;
		flex-direction: column;
	}
	.io .editor {
		flex: 1;
		min-height: 240px;
	}
	.swap {
		align-self: center;
		width: 36px;
		padding: 0;
	}
	.result {
		margin-top: 24px;
		overflow: hidden;
	}
	.stats {
		display: inline-flex;
		gap: 8px;
	}
	.plus {
		color: var(--syn-string);
		font-weight: 600;
	}
	.minus {
		color: var(--syn-tag);
		font-weight: 600;
	}
	.same-note {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.flow {
		margin: 0;
		padding: 20px 24px;
		font-family: var(--font-mono);
		font-size: 14px;
		line-height: 1.75;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 70vh;
		overflow: auto;
	}
	.scroll {
		overflow: auto;
		max-height: 75vh;
	}
	.grid {
		width: 100%;
		border-collapse: collapse;
		table-layout: fixed;
		font-family: var(--font-mono);
		font-size: 13.5px;
		line-height: 1.65;
	}
	.grid td {
		vertical-align: top;
		padding: 0 10px;
	}
	.no {
		width: 52px;
		text-align: right;
		color: var(--faint);
		user-select: none;
		font-size: 12px;
		padding-top: 1px;
	}
	.inline .no {
		width: 44px;
	}
	.code {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.grid:not(.inline) .code.l {
		border-right: 1px solid var(--line);
	}
	.sign {
		display: inline-block;
		width: 1.4em;
		color: var(--faint);
		user-select: none;
	}
	tr.del .code.l,
	tr.change .code.l,
	.inline tr.del .code {
		background: var(--diff-del);
	}
	tr.add .code.r,
	tr.change .code.r,
	.inline tr.add .code {
		background: var(--diff-add);
	}
	.code.empty {
		background: repeating-linear-gradient(-45deg, transparent 0 6px, var(--well) 6px 12px);
	}
	mark {
		color: inherit;
		border-radius: 2px;
	}
	mark.add {
		background: var(--diff-add-strong);
	}
	mark.del {
		background: var(--diff-del-strong);
	}
	.flow mark.del {
		text-decoration: line-through;
		text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
	}
	.fold td {
		padding: 0;
		background: var(--well);
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.fold button {
		width: 100%;
		padding: 6px 12px;
		border: 0;
		background: none;
		font: inherit;
		font-family: var(--font-sans, inherit);
		font-size: 12.5px;
		color: var(--muted);
		cursor: pointer;
	}
	.fold button:hover {
		color: var(--text);
	}
	@media (max-width: 900px) {
		.io {
			grid-template-columns: 1fr;
		}
		.swap {
			justify-self: center;
			transform: rotate(90deg);
		}
	}
</style>
