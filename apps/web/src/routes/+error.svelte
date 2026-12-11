<script lang="ts">
	import { suggestTools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import { SITE_NAME } from '#lib/site.js';

	const missing = $derived(page.status === 404);
	const base = resolve('/').replace(/\/$/, '');
	const path = $derived(page.url.pathname.slice(base.length) || '/');
	const suggestions = $derived(missing ? suggestTools(path) : []);
</script>

<svelte:head>
	<title>{missing ? 'Page not found' : 'Something went wrong'} · {SITE_NAME}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="lost">
	<p class="code" aria-hidden="true">{page.status}</p>

	{#if missing}
		<h1>{path.startsWith('/tools/') ? 'There’s no tool at this address' : 'This page doesn’t exist'}</h1>
		<p class="lede">
			Nothing lives at <code>{path}</code>. The link may be out of date, or a letter went missing on the way.
		</p>
	{:else}
		<h1>Something went wrong</h1>
		<p class="lede">
			The page hit an error while loading{page.error?.message ? `: ${page.error.message}` : '.'} Reloading usually fixes
			it.
		</p>
	{/if}

	<div class="actions">
		<a class="btn primary" href={resolve('/')}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" /></svg>
			Browse all tools
		</a>
		{#if missing}
			<span class="hint">or press <kbd>/</kbd> to search</span>
		{:else}
			<button type="button" class="btn" onclick={() => location.reload()}>Reload</button>
		{/if}
	</div>

	{#if suggestions.length}
		<div class="maybe">
			<h2>Maybe you were looking for</h2>
			<ul>
				{#each suggestions as tool (tool.slug)}
					<li>
						<a href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
							<ToolIcon slug={tool.slug} category={tool.category} size="md" />
							<span class="text">
								<span class="name">{tool.name}</span>
								<span class="desc">{tool.description}</span>
							</span>
							<svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>

<style>
	.lost {
		max-width: 640px;
		padding-top: 24px;
	}
	.code {
		margin: 0 0 8px;
		font-family: var(--font-display);
		font-size: 96px;
		font-weight: 400;
		line-height: 1;
		letter-spacing: -0.04em;
		color: var(--line-strong);
	}
	h1 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 38px;
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.15;
	}
	.lede {
		margin: 14px 0 0;
		font-size: 16.5px;
		line-height: 1.65;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.lede code {
		padding: 2px 6px;
		border-radius: 5px;
		background: var(--hover);
		font-family: var(--font-mono);
		font-size: 14px;
		color: var(--text);
	}
	.actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px 16px;
		margin-top: 28px;
	}
	.actions .btn {
		height: 40px;
		padding: 0 16px;
	}
	.hint {
		font-size: 14px;
		color: var(--faint);
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		margin: 0 2px;
		padding: 0 5px;
		border: 1px solid var(--line);
		border-radius: 5px;
		background: var(--card);
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--muted);
	}
	.maybe {
		margin-top: 48px;
	}
	h2 {
		margin: 0 0 12px;
		font-size: 14px;
		font-weight: 600;
		color: var(--muted);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		overflow: hidden;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	li a {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 18px;
		transition: background 0.12s ease;
	}
	li a:hover {
		background: var(--hover);
	}
	.text {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
	}
	.desc {
		overflow: hidden;
		font-size: 13.5px;
		color: var(--muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.go {
		flex: none;
		width: 16px;
		height: 16px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.15s ease;
	}
	li a:hover .go {
		transform: translateX(3px);
		stroke: var(--text);
	}
	@media (max-width: 640px) {
		.code {
			font-size: 72px;
		}
		h1 {
			font-size: 30px;
		}
	}
</style>
