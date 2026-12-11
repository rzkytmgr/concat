<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { loadJson, saveJson, uid } from '#lib/storage.js';

	interface Item {
		id: string;
		text: string;
		done: boolean;
		created: number;
	}

	let items = $state<Item[]>([]);
	let filter = $state<'all' | 'active' | 'done'>('all');
	let draft = $state('');
	let editing = $state<string | null>(null);
	let ready = $state(false);
	let failed = $state(false);
	let notice = $state('');
	let dragId = $state<string | null>(null);
	let importInput: HTMLInputElement | undefined = $state();

	const isItems = (v: unknown): v is Item[] =>
		Array.isArray(v) && v.every((i) => i && typeof i.id === 'string' && typeof i.text === 'string' && typeof i.done === 'boolean');

	onMount(() => {
		items = loadJson('todo', [], isItems);
		ready = true;
	});
	$effect(() => {
		const snap = $state.snapshot(items);
		if (ready) failed = !saveJson('todo', snap);
	});

	const shown = $derived(items.filter((i) => (filter === 'all' ? true : filter === 'done' ? i.done : !i.done)));
	const left = $derived(items.filter((i) => !i.done).length);
	const doneCount = $derived(items.length - left);

	function add() {
		const lines = draft.split('\n').map((l) => l.trim()).filter(Boolean);
		if (!lines.length) return;
		items = [...items, ...lines.map((text) => ({ id: uid(), text, done: false, created: Date.now() }))];
		draft = '';
		if (filter === 'done') filter = 'all';
	}

	function move(id: string, by: number) {
		const i = items.findIndex((x) => x.id === id);
		const j = i + by;
		if (i < 0 || j < 0 || j >= items.length) return;
		const next = [...items];
		[next[i], next[j]] = [next[j], next[i]];
		items = next;
		tick().then(() => document.getElementById(`todo-${id}`)?.focus());
	}

	function dropOn(targetId: string) {
		if (!dragId || dragId === targetId) return;
		const next = [...items];
		const from = next.findIndex((x) => x.id === dragId);
		const [it] = next.splice(from, 1);
		next.splice(next.findIndex((x) => x.id === targetId), 0, it);
		items = next;
		dragId = null;
	}

	const markdown = $derived(items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n'));

	async function importFile(files: FileList | null) {
		notice = '';
		const f = files?.[0];
		if (!f) return;
		try {
			const text = await f.text();
			let incoming: Item[];
			if (/\.json$/i.test(f.name)) {
				const parsed: unknown = JSON.parse(text);
				if (!isItems(parsed)) throw new Error('not a list');
				incoming = parsed.map((i) => ({ ...i, id: uid(), created: i.created ?? Date.now() }));
			} else {
				incoming = text
					.split('\n')
					.map((l) => l.trim())
					.filter(Boolean)
					.map((l) => {
						const m = /^[-*]\s*\[( |x|X)\]\s*(.*)$/.exec(l);
						return { id: uid(), text: m ? m[2] : l.replace(/^[-*]\s+/, ''), done: m ? m[1] !== ' ' : false, created: Date.now() };
					});
			}
			items = [...items, ...incoming];
			notice = `Added ${incoming.length} ${incoming.length === 1 ? 'item' : 'items'} from ${f.name}.`;
		} catch {
			notice = `Couldn’t read ${f.name}. Use a JSON export from this tool, a Markdown checklist, or one item per line.`;
		}
		if (importInput) importInput.value = '';
	}
</script>

<section class="card" aria-labelledby="todo-title">
	<div class="card-head">
		<h2 class="card-title" id="todo-title">To do</h2>
		<span class="hint">{left} left{doneCount ? `, ${doneCount} done` : ''}</span>
		<div class="card-actions">
			<Segmented
				label="Show"
				size="sm"
				bind:value={filter}
				options={[
					{ value: 'all', label: 'All' },
					{ value: 'active', label: 'Active' },
					{ value: 'done', label: 'Done' }
				]}
			/>
		</div>
	</div>

	<form class="add" onsubmit={(e) => (e.preventDefault(), add())}>
		<input class="input" bind:value={draft} placeholder="Add a task and press Enter" aria-label="New task" autocomplete="off"
			onpaste={(e) => {
				const t = e.clipboardData?.getData('text') ?? '';
				if (t.includes('\n')) {
					e.preventDefault();
					draft = t;
					add();
				}
			}} />
		<button type="submit" class="btn primary" disabled={!draft.trim()}>Add</button>
	</form>

	{#if shown.length}
		<ul>
			{#each shown as item (item.id)}
				<li
					class:done={item.done}
					class:drag={dragId === item.id}
					draggable={editing !== item.id}
					ondragstart={() => (dragId = item.id)}
					ondragend={() => (dragId = null)}
					ondragover={(e) => e.preventDefault()}
					ondrop={() => dropOn(item.id)}
				>
					<span class="grip" aria-hidden="true">⋮⋮</span>
					<input type="checkbox" class="check" bind:checked={item.done} aria-label="Done: {item.text}" />
					{#if editing === item.id}
						<!-- svelte-ignore a11y_autofocus -->
						<input
							class="input edit"
							bind:value={item.text}
							autofocus
							onblur={() => {
								item.text = item.text.trim();
								if (!item.text) items = items.filter((x) => x.id !== item.id);
								editing = null;
							}}
							onkeydown={(e) => (e.key === 'Enter' || e.key === 'Escape') && e.currentTarget.blur()}
							aria-label="Edit task"
						/>
					{:else}
						<button
							type="button"
							id="todo-{item.id}"
							class="text"
							ondblclick={() => (editing = item.id)}
							onkeydown={(e) => {
								if (e.altKey && e.key === 'ArrowUp') (e.preventDefault(), move(item.id, -1));
								if (e.altKey && e.key === 'ArrowDown') (e.preventDefault(), move(item.id, 1));
								if (e.key === 'Enter' || e.key === 'F2') (e.preventDefault(), (editing = item.id));
							}}
							title="Double-click or Enter to edit, Alt+↑/↓ to move"
						>
							{item.text}
						</button>
					{/if}
					<button type="button" class="btn quiet del" onclick={() => (items = items.filter((x) => x.id !== item.id))} aria-label="Delete {item.text}">✕</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty">
			{items.length === 0 ? 'Nothing to do yet.' : filter === 'done' ? 'Nothing finished yet.' : 'All done.'}
		</p>
	{/if}

	<div class="foot">
		<button type="button" class="btn quiet" onclick={() => (items = items.filter((i) => !i.done))} disabled={!doneCount}>Clear done</button>
		<span class="spacer"></span>
		<button type="button" class="btn quiet" onclick={() => importInput?.click()}>Import</button>
		<input bind:this={importInput} type="file" accept=".json,.md,.txt" hidden onchange={(e) => importFile(e.currentTarget.files)} />
		<button type="button" class="btn quiet" onclick={() => download('todo.md', markdown + '\n', 'text/markdown')} disabled={!items.length}>Export .md</button>
		<button type="button" class="btn quiet" onclick={() => download('todo.json', JSON.stringify(items, null, 2), 'application/json')} disabled={!items.length}>Export .json</button>
	</div>
</section>

{#if notice}<p class="msg" role="status">{notice}</p>{/if}
{#if failed}<p class="msg err" role="alert">This browser isn’t letting the list be saved (private window or blocked storage). Export it before you leave.</p>{/if}

<div class="notes">
	<p>
		The list lives in this browser’s local storage and is saved on every change. It isn’t synced anywhere, so a different
		browser or device starts empty; use Export and Import to move it. Pasting several lines into the box adds one task
		per line, and importing accepts a Markdown checklist (<code>- [ ] task</code>) as well as this tool’s JSON.
	</p>
	<p>
		Drag a task by its handle to reorder it, or focus it and press <kbd>Alt</kbd> + <kbd>↑</kbd>/<kbd>↓</kbd>. Double-click
		or press <kbd>Enter</kbd> on a task to edit it; emptying the text deletes it.
	</p>
</div>

<style>
	h2 {
		margin: 0;
	}
	.add {
		display: flex;
		gap: 8px;
		padding: 16px 24px;
		border-bottom: 1px solid var(--line);
	}
	.add .input {
		flex: 1;
	}
	ul {
		margin: 0;
		padding: 6px 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 12px 4px 10px;
	}
	li:hover {
		background: var(--well);
	}
	li.drag {
		opacity: 0.4;
	}
	.grip {
		width: 14px;
		font-size: 12px;
		letter-spacing: -3px;
		color: var(--line-strong);
		cursor: grab;
		user-select: none;
	}
	.check {
		width: 18px;
		height: 18px;
		flex: none;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.text {
		flex: 1;
		min-width: 0;
		padding: 9px 6px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font: inherit;
		font-size: 15px;
		color: var(--text);
		text-align: left;
		overflow-wrap: anywhere;
		cursor: text;
	}
	.done .text {
		color: var(--faint);
		text-decoration: line-through;
	}
	.edit {
		flex: 1;
		height: 38px;
	}
	.del {
		opacity: 0;
	}
	li:hover .del,
	.del:focus-visible {
		opacity: 1;
	}
	.empty {
		margin: 0;
		padding: 32px 24px;
		text-align: center;
		color: var(--faint);
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		padding: 10px 16px;
		border-top: 1px solid var(--line);
	}
	.spacer {
		flex: 1;
	}
	.msg {
		margin: 12px 0 0;
		font-size: 14px;
		color: var(--muted);
	}
	.msg.err {
		color: var(--danger);
	}
	@media (hover: none) {
		.del {
			opacity: 1;
		}
	}
</style>
