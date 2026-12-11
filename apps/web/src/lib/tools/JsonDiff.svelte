<script lang="ts">
	import { jsonDiff, parseJson, toJsonPatch, type JsonChange } from '@concat/core';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';

	let left = $state('');
	let right = $state('');
	let ignoreArrayOrder = $state(false);
	let filter = $state<'all' | JsonChange['kind']>('all');

	const parse = (text: string) => {
		if (!text.trim()) return { ok: false as const, error: '' };
		try {
			return { ok: true as const, value: parseJson(text) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	};
	const a = $derived(parse(left));
	const b = $derived(parse(right));
	const changes = $derived(a.ok && b.ok ? jsonDiff(a.value, b.value, { ignoreArrayOrder }) : null);
	const counts = $derived({
		added: changes?.filter((c) => c.kind === 'added').length ?? 0,
		removed: changes?.filter((c) => c.kind === 'removed').length ?? 0,
		changed: changes?.filter((c) => c.kind === 'changed').length ?? 0
	});
	const shown = $derived((changes ?? []).filter((c) => filter === 'all' || c.kind === filter));
	const patch = $derived(changes && !ignoreArrayOrder ? JSON.stringify(toJsonPatch(changes), null, 2) : '');

	const preview = (v: unknown) => {
		const s = JSON.stringify(v);
		return s === undefined ? 'undefined' : s.length > 140 ? `${s.slice(0, 140)}…` : s;
	};
	const typeOf = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

	function swap() {
		[left, right] = [right, left];
	}
	function format(which: 'l' | 'r') {
		const p = which === 'l' ? a : b;
		if (!p.ok) return;
		const out = JSON.stringify(p.value, null, 2);
		if (which === 'l') left = out;
		else right = out;
	}
</script>

<div class="io">
	{#each [{ k: 'l' as const, label: 'Original', id: 'jd-a', p: a }, { k: 'r' as const, label: 'Changed', id: 'jd-b', p: b }] as side (side.k)}
		<div class="card">
			<div class="card-head">
				<label class="card-title" for={side.id}>{side.label}</label>
				{#if side.p.ok}<span class="hint">Valid JSON</span>{/if}
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => format(side.k)} disabled={!side.p.ok}>Format</button>
					<button type="button" class="btn quiet" onclick={() => (side.k === 'l' ? (left = '') : (right = ''))} disabled={side.k === 'l' ? !left : !right}>Clear</button>
				</div>
			</div>
			{#if side.k === 'l'}
				<CodeEditor id={side.id} lang="json" bind:value={left} placeholder={'{"name": "concat", "version": 1}'} />
			{:else}
				<CodeEditor id={side.id} lang="json" bind:value={right} placeholder={'{"name": "concat", "version": 2, "tags": ["new"]}'} />
			{/if}
			{#if side.p.error}
				<p class="notice is-error" role="alert">
					<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
					{side.p.error}
				</p>
			{/if}
		</div>
		{#if side.k === 'l'}
			<button type="button" class="btn swap" onclick={swap} title="Swap the two sides" aria-label="Swap the two sides">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
			</button>
		{/if}
	{/each}
</div>

<div class="bar">
	<label class="switch"><input type="checkbox" bind:checked={ignoreArrayOrder} /> Ignore the order of items in arrays</label>
</div>

{#if changes}
	<section class="card result" aria-labelledby="jd-res">
		<div class="card-head">
			<h2 class="card-title" id="jd-res">Changes</h2>
			{#if changes.length}
				<div class="filters" role="radiogroup" aria-label="Show">
					{#each [['all', `All ${changes.length}`], ['added', `Added ${counts.added}`], ['removed', `Removed ${counts.removed}`], ['changed', `Changed ${counts.changed}`]] as [k, label] (k)}
						<button type="button" role="radio" aria-checked={filter === k} class="f {k}" class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{label}</button>
					{/each}
				</div>
				<div class="card-actions">
					{#if patch}<CopyButton value={patch} label="Copy JSON Patch" />{/if}
				</div>
			{/if}
		</div>
		{#if !changes.length}
			<p class="empty">The two documents are equal{ignoreArrayOrder ? ' when array order is ignored' : ''}. Key order never matters.</p>
		{:else}
			<div class="scroll">
				<table>
					<thead><tr><th>Path</th><th>Change</th><th>Before</th><th>After</th></tr></thead>
					<tbody>
						{#each shown as c (c.path + c.kind)}
							<tr>
								<td class="path"><code>{c.path}</code></td>
								<td><span class="badge {c.kind}">{c.kind}</span>{#if c.kind === 'changed' && typeOf(c.before) !== typeOf(c.after)}<span class="type">{typeOf(c.before)} → {typeOf(c.after)}</span>{/if}</td>
								<td class="v del">{#if c.kind !== 'added'}<code>{preview(c.before)}</code>{/if}</td>
								<td class="v add">{#if c.kind !== 'removed'}<code>{preview(c.after)}</code>{/if}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
{/if}

<div class="notes">
	<p>
		Objects are compared key by key, so the order of keys and the formatting don’t count as changes. Arrays are compared
		position by position: inserting an item at the start shows every later item as changed. If the order of a list doesn’t
		matter to you, turn on “Ignore the order of items in arrays”.
	</p>
	<p>
		Paths use the <code>$.a.b[0]</code> style. The JSON Patch (RFC 6902) uses JSON Pointers and turns the original into the
		changed document when applied in order. It isn’t offered when array order is ignored, since the indexes no longer line
		up. <code>1</code> and <code>1.0</code> are the same number in JSON and count as equal.
	</p>
</div>

<style>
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
	.io :global(.code-edit textarea) {
		min-height: 300px;
	}
	.io .notice {
		margin: 0;
		border-radius: 0 0 var(--radius-lg) var(--radius-lg);
	}
	.swap {
		align-self: center;
		width: 36px;
		padding: 0;
	}
	.bar {
		margin: 16px 0 0;
	}
	.result {
		margin-top: 20px;
		overflow: hidden;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.f {
		padding: 3px 10px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-size: 12.5px;
		color: var(--muted);
		cursor: pointer;
	}
	.f.on {
		border-color: var(--text);
		color: var(--text);
		font-weight: 600;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.scroll {
		overflow: auto;
		max-height: 600px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
	}
	th,
	td {
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	th {
		position: sticky;
		top: 0;
		background: var(--card);
		font-size: 12.5px;
		font-weight: 600;
		color: var(--muted);
	}
	th:first-child,
	td:first-child {
		padding-left: 24px;
	}
	th:last-child,
	td:last-child {
		padding-right: 24px;
	}
	tbody tr:last-child td {
		border-bottom: 0;
	}
	.path code,
	.v code {
		white-space: pre-wrap;
		word-break: break-all;
	}
	.v {
		width: 30%;
	}
	.v.del code {
		color: var(--syn-tag);
	}
	.v.add code {
		color: var(--syn-string);
	}
	.badge {
		display: inline-block;
		padding: 1px 8px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
	}
	.badge.added {
		background: var(--diff-add);
		color: var(--syn-string);
	}
	.badge.removed {
		background: var(--diff-del);
		color: var(--syn-tag);
	}
	.badge.changed {
		background: var(--well);
		color: var(--syn-number);
	}
	.type {
		display: block;
		margin-top: 4px;
		font-size: 12px;
		color: var(--faint);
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
