<script lang="ts">
	import { jsonDiff, parseJson, toJsonPatch, type JsonChange } from '@concat/core';
	import CompareWorkspace from '#lib/components/CompareWorkspace.svelte';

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

	const total = $derived(changes?.length ?? 0);
	const status = $derived.by(() => {
		if (!a.ok && a.error) return { tone: 'bad' as const, text: `Invalid JSON in the original${lineAt(a.error)}` };
		if (!b.ok && b.error) return { tone: 'bad' as const, text: `Invalid JSON in the changed side${lineAt(b.error)}` };
		if (!changes) return { tone: 'idle' as const, text: a.ok || b.ok ? 'Waiting for the other side' : 'Waiting for input' };
		if (!total) return { tone: 'same' as const, text: 'No differences' };
		return { tone: 'ok' as const, text: `${total} ${total === 1 ? 'change' : 'changes'}` };
	});
	function lineAt(error: string) {
		const m = /line (\d+),? column (\d+)/i.exec(error);
		return m ? ` · line ${m[1]}, column ${m[2]}` : '';
	}

	const SAMPLE = {
		left: JSON.stringify(
			{ name: 'concat', version: '0.1.0', private: true, tools: ['json-format', 'base64', 'uuid'], build: { target: 'es2022', minify: true }, license: 'MIT' },
			null,
			2
		),
		right: JSON.stringify(
			{ name: 'concat', version: '0.2.0', tools: ['json-format', 'base64', 'sql-format'], build: { target: 'es2023', minify: true, sourcemap: false }, license: 'Apache-2.0' },
			null,
			2
		)
	};

	function format(which: 'l' | 'r') {
		const p = which === 'l' ? a : b;
		if (!p.ok) return;
		const out = JSON.stringify(p.value, null, 2);
		if (which === 'l') left = out;
		else right = out;
	}
</script>

<CompareWorkspace
	id="jd"
	name="JSON diff"
	bind:left
	bind:right
	lang="json"
	leftPlaceholder={'Paste the original JSON here, or drop a .json file\n\n{"name": "concat", "version": 1}'}
	rightPlaceholder={'Paste the changed JSON here, or drop a .json file\n\n{"name": "concat", "version": 2, "tags": ["new"]}'}
	leftError={a.ok ? '' : a.error}
	rightError={b.ok ? '' : b.error}
	accept=".json,application/json,text/plain"
	sample={SAMPLE}
	{status}
	extra={total ? `+${counts.added} −${counts.removed} ~${counts.changed}` : ''}
	copyText={patch}
	copyLabel="Copy patch"
	saveFile={{ text: patch, name: 'changes.patch.json', mime: 'application/json-patch+json' }}
>
	{#snippet options()}
		<label class="switch" title="Ignore the order of items in arrays"><input type="checkbox" bind:checked={ignoreArrayOrder} /> Ignore array order</label>
	{/snippet}

	{#snippet paneTools(side)}
		{@const p = side === 'left' ? a : b}
		<button type="button" class="link" onclick={() => format(side === 'left' ? 'l' : 'r')} disabled={!p.ok} title="Indent this side with 2 spaces">Format</button>
	{/snippet}

	{#snippet resultTools()}
		{#if changes?.length}
			<div class="filters" role="radiogroup" aria-label="Show">
				{#each [['all', `All ${changes.length}`], ['added', `Added ${counts.added}`], ['removed', `Removed ${counts.removed}`], ['changed', `Changed ${counts.changed}`]] as [k, label] (k)}
					<button type="button" role="radio" aria-checked={filter === k} class="f {k}" class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{label}</button>
				{/each}
			</div>
		{/if}
		{#if changes?.length && ignoreArrayOrder}<span class="push hint">No JSON Patch while array order is ignored</span>{/if}
	{/snippet}

	{#snippet result()}
		{#if !changes}
			<p class="empty">{a.error || b.error ? 'Fix the JSON above to see the changes.' : 'Paste a JSON document on each side, or press Sample, to see what changed.'}</p>
		{:else if !changes.length}
			<p class="empty">The two documents are equal{ignoreArrayOrder ? ' when array order is ignored' : ''}. Key order never matters.</p>
		{:else}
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
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Objects are compared key by key, so the order of keys and the formatting don’t count as changes. Arrays are compared
		position by position: inserting an item at the start shows every later item as changed. If the order of a list doesn’t
		matter to you, turn on “Ignore array order”.
	</p>
	<p>
		Paths use the <code>$.a.b[0]</code> style. The JSON Patch (RFC 6902) uses JSON Pointers and turns the original into the
		changed document when applied in order. It isn’t offered when array order is ignored, since the indexes no longer line
		up. <code>1</code> and <code>1.0</code> are the same number in JSON and count as equal.
	</p>
	{/snippet}
</CompareWorkspace>

<style>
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
		padding: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
	}
	.hint {
		font-size: 12.5px;
		color: var(--faint);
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
		padding-left: 20px;
	}
	th:last-child,
	td:last-child {
		padding-right: 20px;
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
</style>
