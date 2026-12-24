<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		items,
		after,
		children
	}: {
		items: { label: string; href?: string }[];
		/** Rendered right after the last crumb, e.g. a switcher for sibling pages. */
		after?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<!-- A white band under the navbar that spans the whole window while its content
     stays in the page column. The band is drawn with spread shadows and clipped
     at the top and bottom, so it never causes horizontal scrolling. -->
<div class="page-bar">
	<nav class="crumbs" aria-label="Breadcrumb">
		<ol>
			{#each items as item, i (i)}
				<li>
					{#if i > 0}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>{/if}
					{#if item.href}
						<a href={item.href}>{item.label}</a>
					{:else}
						<span class="here" aria-current="page">{item.label}</span>
					{/if}
				</li>
			{/each}
		</ol>
		{#if after}{@render after()}{/if}
	</nav>
	{#if children}
		<div class="tail">{@render children()}</div>
	{/if}
</div>

<style>
	.page-bar {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 60px;
		margin: -48px 0 24px;
		padding: 12px 0;
		background: var(--card);
		box-shadow:
			0 0 0 100vmax var(--card),
			0 1px 0 100vmax var(--line);
		clip-path: inset(0 -100vmax -1px);
	}
	.crumbs {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}
	ol {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 14px;
		white-space: nowrap;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	a {
		color: var(--muted);
	}
	a:hover {
		color: var(--text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.here {
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 600;
		color: var(--text);
	}
	svg {
		flex: none;
		width: 13px;
		height: 13px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* The switcher sits right after the last crumb; drop the dropdown's own pull-left. */
	.crumbs :global(.trigger.iconic) {
		width: 28px;
		height: 28px;
		margin-left: 0;
	}
	.crumbs :global(.trigger.iconic svg) {
		width: 15px;
		height: 15px;
	}
	.tail {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: none;
	}
	@media (max-width: 1200px) {
		.page-bar {
			margin-top: -40px;
		}
	}
	@media (max-width: 960px) {
		.page-bar {
			min-height: 56px;
			margin: -32px 0 20px;
			padding: 8px 0;
		}
	}
</style>
