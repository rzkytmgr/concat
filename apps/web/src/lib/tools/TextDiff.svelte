<script lang="ts">
	import { diffText, unifiedDiff, type DiffMode, type DiffPart, type DiffRow } from '@concat/core';
	import CompareWorkspace from '#lib/components/CompareWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let left = $state('');
	let right = $state('');
	let mode = $state<DiffMode>('line');
	let view = $state<'split' | 'inline'>('split');
	let ignoreCase = $state(false);
	let ignoreWhitespace = $state(false);
	let expanded = $state<Record<number, boolean>>({});

	const ready = $derived(left !== '' || right !== '');
	const diff = $derived(ready ? diffText(left, right, { mode, ignoreCase, ignoreWhitespace: mode === 'line' && ignoreWhitespace }) : null);
	const patch = $derived(ready && mode === 'line' ? unifiedDiff(left, right) : '');

	type Block = { kind: 'rows'; rows: DiffRow[] } | { kind: 'fold'; start: number; rows: DiffRow[] };
	const CONTEXT = 3;

	const blocks = $derived.by(() => {
		const rows = diff?.rows ?? [];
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

	const unit = $derived(mode === 'line' ? 'lines' : 'characters');
	const status = $derived.by(() => {
		if (!diff) return { tone: 'idle' as const, text: 'Waiting for input' };
		if (diff.identical) return { tone: 'same' as const, text: 'No differences' };
		return { tone: 'ok' as const, text: `+${diff.added.toLocaleString()} −${diff.removed.toLocaleString()} ${unit}` };
	});
	const patchOut = $derived(diff && !diff.identical ? patch : '');

	const SAMPLE = {
		left: `server {
    listen 80;
    server_name concat.example;

    root /var/www/concat;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 7d;
    }

    gzip on;
    gzip_types text/css application/javascript;
}
`,
		right: `server {
    listen 443 ssl;
    server_name concat.example www.concat.example;

    root /var/www/concat;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    gzip on;
    gzip_types text/css application/javascript image/svg+xml;
}
`
	};
</script>

{#snippet parts(list: DiffPart[] | undefined, text: string)}
	{#if list}{#each list as p, i (i)}{#if p.kind === 'same'}{p.text}{:else}<mark class={p.kind}>{p.text}</mark>{/if}{/each}{:else}{text}{/if}
{/snippet}

<CompareWorkspace
	id="diff"
	name="Text diff"
	bind:left
	bind:right
	leftPlaceholder="Paste the original text here, or drop a file"
	rightPlaceholder="Paste the changed text here, or drop a file"
	accept="text/*,.txt,.md,.csv,.log,.json,.yaml,.yml,.xml,.html,.css,.js,.ts,.py,.sql,.conf,.ini,.env"
	sample={SAMPLE}
	resultLabel="Differences"
	{status}
	copyText={patchOut}
	copyLabel="Copy patch"
	saveFile={mode === 'line' ? { text: patchOut, name: 'changes.diff', mime: 'text/x-diff' } : undefined}
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Compare</span>
		<Segmented
			label="Compare by"
			size="sm"
			bind:value={mode}
			options={[
				{ value: 'line', label: 'Lines' },
				{ value: 'word', label: 'Words' },
				{ value: 'char', label: 'Characters' }
			]}
		/>
		<label class="switch"><input type="checkbox" bind:checked={ignoreCase} /> Ignore case</label>
		{#if mode === 'line'}
			<label class="switch" title="Treat runs of spaces as one and ignore them at line ends"><input type="checkbox" bind:checked={ignoreWhitespace} /> Ignore spaces</label>
		{/if}
	{/snippet}

	{#snippet resultTools()}
		{#if diff && !diff.identical}
			<span class="stats">
				<span class="plus">+{diff.added.toLocaleString()}</span>
				<span class="minus">−{diff.removed.toLocaleString()}</span>
				{unit}
			</span>
		{/if}
		{#if mode === 'line' && diff && !diff.identical}
			<span class="push"></span>
			<Segmented
				label="View"
				size="sm"
				bind:value={view}
				options={[
					{ value: 'split', label: 'Side by side' },
					{ value: 'inline', label: 'Inline' }
				]}
			/>
		{/if}
	{/snippet}

	{#snippet result()}
		{#if !diff}
			<p class="same-note">Paste text on each side, or press Sample, to see the differences.</p>
		{:else if diff.identical}
			<p class="same-note">Both sides are the same{ignoreCase || ignoreWhitespace ? ' with the current options' : ''}.</p>
		{:else if mode !== 'line'}
			<pre class="flow">{@render parts(diff.parts, '')}</pre>
		{:else}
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
		{/if}
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</CompareWorkspace>

<style>
	.stats {
		display: inline-flex;
		gap: 8px;
		font-family: var(--font-mono);
		font-size: 12px;
		text-transform: none;
		letter-spacing: 0;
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
		padding: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
	}
	.flow {
		margin: 0;
		padding: 16px 20px;
		font-family: var(--font-mono);
		font-size: 14px;
		line-height: 1.75;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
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
</style>
