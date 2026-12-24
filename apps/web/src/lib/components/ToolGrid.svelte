<script lang="ts">
	import type { ToolMeta } from '@concat/core';
	import { resolve } from '$app/paths';
	import ToolIcon from './ToolIcon.svelte';

	// The tool card grid shared by the home page and the category pages.
	let { tools, id }: { tools: readonly ToolMeta[]; id?: string } = $props();
</script>

<ul {id} class="tool-grid">
	{#each tools as tool (tool.slug)}
		{@const planned = tool.status === 'planned'}
		<li>
			<a class="tool-card" class:planned href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
				<span class="tool-top">
					<ToolIcon slug={tool.slug} category={tool.category} size="md" dim={planned} />
					{#if planned}<span class="pill">Planned</span>{/if}
				</span>
				<span class="tool-name">{tool.name}</span>
				<span class="tool-desc">{tool.description}</span>
			</a>
		</li>
	{/each}
</ul>

<style>
	.tool-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tool-grid li {
		display: flex;
	}
	.tool-card {
		display: flex;
		flex-direction: column;
		width: 100%;
		padding: 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		color: inherit;
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			transform 0.15s ease;
	}
	.tool-card:hover {
		border-color: var(--line-strong);
		box-shadow: 0 6px 18px -10px rgb(0 0 0 / 0.25);
		transform: translateY(-1px);
	}
	.tool-card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.tool-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}
	.tool-name {
		margin-top: 14px;
		font-size: 15px;
		font-weight: 600;
		line-height: 1.35;
	}
	.tool-desc {
		display: -webkit-box;
		margin-top: 4px;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--muted);
	}
	.tool-card.planned .tool-name,
	.tool-card.planned .tool-desc {
		color: var(--faint);
	}
	@media (prefers-reduced-motion: reduce) {
		.tool-card {
			transition: none;
		}
		.tool-card:hover {
			transform: none;
		}
	}
	@media (max-width: 640px) {
		/* One column on phones: icon beside the text keeps each card short. */
		.tool-card {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			grid-template-areas: 'icon name' 'icon desc';
			column-gap: 12px;
			align-items: start;
			padding: 14px;
		}
		.tool-top {
			display: contents;
		}
		.tool-top :global(.tile) {
			grid-area: icon;
		}
		.tool-top .pill {
			grid-area: name;
			justify-self: end;
		}
		.tool-name {
			grid-area: name;
			margin-top: 0;
		}
		.tool-desc {
			grid-area: desc;
		}
	}
</style>
