<script lang="ts">
	import { gitignore, gitignoreTemplates } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';

	let picked = $state<string[]>(['node', 'env', 'logs', 'macos', 'windows', 'vscode']);
	let extra = $state('');
	let filter = $state('');

	const groups = ['Languages', 'Frameworks', 'Tools', 'Systems'] as const;
	const visible = $derived(
		gitignoreTemplates.filter((t) => !filter.trim() || t.name.toLowerCase().includes(filter.trim().toLowerCase()))
	);
	const output = $derived(gitignore(picked, extra));
	const patterns = $derived(output.split('\n').filter((l) => l && !l.startsWith('#')).length);
	const own = $derived(extra.split(/\r?\n/).filter((l) => l.trim()).length);
</script>

<GeneratorWorkspace
	id="gi"
	name=".gitignore generator"
	{output}
	lang="gitignore"
	fileName=".gitignore"
	outputLabel="File"
	placeholder="Pick a template on the left, or type your own patterns"
	okLabel={picked.length ? `${picked.length} ${picked.length === 1 ? 'template' : 'templates'} · ${patterns} ${patterns === 1 ? 'pattern' : 'patterns'}` : `${patterns} own ${patterns === 1 ? 'pattern' : 'patterns'}`}
	idleLabel="Pick a template"
	sideLabel="Templates"
>
	{#snippet side()}
		<div class="ws-side-head">
			<h2>Templates</h2>
			<span>{picked.length} of {gitignoreTemplates.length}</span>
			<button type="button" class="ws-link push" onclick={() => (picked = [])} disabled={!picked.length}>Clear</button>
		</div>
		<div class="filter">
			<input class="ws-input" type="search" bind:value={filter} placeholder="Filter templates" aria-label="Filter templates" spellcheck="false" />
		</div>
		<div class="ws-side-list">
			{#each groups as g (g)}
				{@const items = visible.filter((t) => t.group === g)}
				{#if items.length}
					<h3>{g}</h3>
					{#each items as t (t.id)}
						<label class="ws-check"><input type="checkbox" value={t.id} bind:group={picked} /> {t.name}</label>
					{/each}
				{/if}
			{/each}
			{#if !visible.length}<p class="none">No template matches “{filter.trim()}”.</p>{/if}
		</div>
		<div class="ws-side-foot">
			<label class="own" for="gi-extra">Your own patterns {#if own}<span>{own}</span>{/if}</label>
			<textarea id="gi-extra" class="ws-input area" bind:value={extra} rows="4" spellcheck="false" placeholder={'secrets/\n*.local.json'}></textarea>
		</div>
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</GeneratorWorkspace>

<style>
	.filter {
		flex: none;
		padding: 10px 16px 2px;
	}
	.filter input {
		width: 100%;
	}
	h3 {
		margin: 12px 8px 4px;
		font-size: 12px;
		font-weight: 500;
		color: var(--faint);
	}
	h3:first-child {
		margin-top: 4px;
	}
	.none {
		margin: 8px;
		font-size: 13px;
		color: var(--faint);
	}
	.own {
		display: flex;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	.own span {
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--faint);
	}
	.area {
		height: auto;
		padding: 7px 8px;
		line-height: 1.5;
		resize: vertical;
	}
</style>
