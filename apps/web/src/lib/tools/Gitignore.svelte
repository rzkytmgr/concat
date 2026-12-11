<script lang="ts">
	import { gitignore, gitignoreTemplates } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';

	let picked = $state<string[]>(['node', 'env', 'logs', 'macos', 'windows', 'vscode']);
	let extra = $state('');
	let filter = $state('');

	const groups = ['Languages', 'Frameworks', 'Tools', 'Systems'] as const;
	const visible = $derived(
		gitignoreTemplates.filter((t) => !filter.trim() || t.name.toLowerCase().includes(filter.trim().toLowerCase()))
	);
	const output = $derived(gitignore(picked, extra));

	const toggle = (id: string) => (picked = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
</script>

<div class="layout">
	<div class="col">
		<section class="card" aria-labelledby="gi-tpl">
			<div class="card-head">
				<h2 class="card-title" id="gi-tpl">Templates</h2>
				<span class="hint">{picked.length} picked</span>
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => (picked = [])} disabled={!picked.length}>Clear</button>
				</div>
			</div>
			<div class="card-body">
				<input class="input" bind:value={filter} placeholder="Filter templates" aria-label="Filter templates" />
				{#each groups as g (g)}
					{@const items = visible.filter((t) => t.group === g)}
					{#if items.length}
						<h3>{g}</h3>
						<div class="chips">
							{#each items as t (t.id)}
								<button type="button" class="chip" aria-pressed={picked.includes(t.id)} onclick={() => toggle(t.id)}>{t.name}</button>
							{/each}
						</div>
					{/if}
				{/each}
			</div>
		</section>
		<section class="card">
			<div class="card-head"><label class="card-title" for="gi-extra">Your own patterns</label></div>
			<textarea id="gi-extra" class="editor is-data" bind:value={extra} spellcheck="false" placeholder={'secrets/\n*.local.json'}></textarea>
		</section>
	</div>
	<div class="side">
		<OutputCard id="gi-out" lang="gitignore" title=".gitignore" value={output} filename=".gitignore" rows={24} placeholder="Pick a template" />
	</div>
</div>

<div class="notes">
	<p>
		Patterns that appear in more than one template are written once, under the first template that has them. A
		pattern starting with <code>!</code> brings back a file an earlier line ignored, which is how
		<code>.env.example</code> stays tracked while <code>.env</code> doesn’t.
	</p>
	<p>
		.gitignore only affects untracked files. If something is already committed, remove it from the index with
		<code>git rm --cached &lt;file&gt;</code> and commit; it stays on your disk. Editor and OS files can also go in your
		global ignore file (<code>core.excludesFile</code>) so every repository skips them.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.side {
		position: sticky;
		top: calc(var(--bar-h) + 20px);
	}
	h2 {
		margin: 0;
	}
	h3 {
		margin: 22px 0 10px;
		font-size: 13px;
		font-weight: 500;
		color: var(--faint);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		height: 34px;
		padding: 0 14px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font: inherit;
		font-size: 14px;
		color: var(--text);
		cursor: pointer;
	}
	.chip:hover {
		border-color: var(--line-strong);
	}
	.chip[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--on-accent);
	}
	.editor {
		min-height: 140px;
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.side {
			position: static;
		}
	}
</style>
