<script lang="ts">
	import { categories, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import ToolGrid from '#lib/components/ToolGrid.svelte';
	import PageCrumbs from '#lib/components/PageCrumbs.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, categoryBlurb, categoryGlyph, categoryIntro, categoryPath, SITE_NAME, toolPath } from '#lib/site.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const category = $derived(data.category);
	const info = $derived(categoryIntro[category.id]);
	const others = $derived(categories.filter((c) => c.id !== category.id));
	const readyCount = (id: string) => tools.filter((t) => t.category === id && t.status === 'ready').length;
	const options = categories.map((c) => ({ value: c.id, label: c.name }));

	function switchTo(id: string) {
		if (id !== category.id) goto(resolve('/category/[id]', { id }) + '/');
	}
	const title = $derived(`${info.title}: ${data.items.length} free online tools | ${SITE_NAME}`);
	const description = $derived(
		`${info.intro} ${data.items.length} tools, free, and all of them run in your browser.`.length <= 160
			? `${info.intro} ${data.items.length} tools, free, and all of them run in your browser.`
			: info.intro
	);
	const jsonLd = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			name: info.title,
			description: info.intro,
			url: absolute(categoryPath(category.id)),
			inLanguage: 'en',
			isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absolute('/') },
			mainEntity: {
				'@type': 'ItemList',
				itemListElement: data.items.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: absolute(toolPath(t.slug)) }))
			}
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'All tools', item: absolute('/') },
				{ '@type': 'ListItem', position: 2, name: category.name, item: absolute(categoryPath(category.id)) }
			]
		}
	]);
</script>

<Seo title={title.length <= 60 ? title : `${info.title} | ${SITE_NAME}`} {description} path={categoryPath(category.id)} {jsonLd} />

<PageCrumbs items={[{ label: 'All tools', href: resolve('/') }, { label: category.name }]}>
	{#snippet after()}
		<Dropdown value={category.id} {options} label="Switch to another category" align="start" onchange={switchTo}>
			{#snippet icon()}
				<svg class="switch-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6l3-3 3 3M5 10l3 3 3-3" /></svg>
			{/snippet}
		</Dropdown>
	{/snippet}
	<span class="bar-note">{data.items.length} {data.items.length === 1 ? 'tool' : 'tools'}</span>
</PageCrumbs>

<header class="intro">
	<ToolIcon slug={categoryGlyph[category.id]} category={category.id} size="md" />
	<h1>{info.title}</h1>
	<p class="lede">{info.intro}</p>
	<ul class="badges" aria-label="Privacy">
		<li>Runs in this tab</li>
		<li>Nothing uploaded</li>
	</ul>
</header>

<ToolGrid tools={data.items} />

<nav class="others" aria-labelledby="more-title">
	<h2 id="more-title">Other categories</h2>
	<ul>
		{#each others as c (c.id)}
			<li>
				<a class="chip" href={resolve('/category/[id]', { id: c.id }) + '/'} title={categoryBlurb[c.id]}>
					<ToolIcon slug={categoryGlyph[c.id]} category={c.id} size="sm" />
					{c.name}
					<span class="chip-count">{readyCount(c.id)}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.bar-note {
		font-size: 13.5px;
		color: var(--faint);
	}
	.switch-icon {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	/* Page intro in the home hero's type, scaled down and left-aligned like the tool pages. */
	.intro {
		margin: 8px 0 32px;
	}
	.intro h1 {
		margin: 18px 0 0;
		font-family: var(--font-hero);
		font-size: clamp(30px, 4vw, 40px);
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: -0.03em;
		word-spacing: 0.04em;
		color: var(--text);
	}
	.lede {
		max-width: 64ch;
		margin: 12px 0 0;
		font-size: 16px;
		line-height: 1.6;
		color: var(--muted);
	}
	.intro .badges {
		margin-top: 16px;
	}

	.others {
		margin-top: 56px;
	}
	.others h2 {
		margin: 0 0 12px;
		font-family: var(--font-sans);
		font-size: 15px;
		font-weight: 600;
		color: var(--muted);
	}
	.others ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	/* Same pill as the category filter on the home page, as a plain link. */
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 12px 0 5px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-size: 13.5px;
		font-weight: 500;
		color: var(--text);
		white-space: nowrap;
		transition: border-color 0.12s ease;
	}
	.chip :global(.tile) {
		border-radius: 999px;
	}
	.chip:hover {
		border-color: var(--line-strong);
	}
	.chip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.chip-count {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--faint);
	}

	@media (max-width: 640px) {
		.intro {
			margin: 0 0 24px;
		}
		.lede {
			font-size: 15px;
		}
		.others {
			margin-top: 44px;
		}
	}
</style>
