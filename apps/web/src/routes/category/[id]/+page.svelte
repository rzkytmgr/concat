<script lang="ts">
	import { categories } from '@concat/core';
	import { resolve } from '$app/paths';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, categoryIntro, categoryPath, SITE_NAME, toolPath } from '#lib/site.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const category = $derived(data.category);
	const info = $derived(categoryIntro[category.id]);
	const others = $derived(categories.filter((c) => c.id !== category.id));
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

<header class="page-head">
	<h1>{info.title}</h1>
	<p class="lede">{info.intro} Everything runs inside this browser tab, so nothing you paste or open is uploaded.</p>
</header>

<ul class="list">
	{#each data.items as tool (tool.slug)}
		<li>
			<a class="tool" href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
				<ToolIcon slug={tool.slug} category={tool.category} />
				<span class="text">
					<h2>{tool.name}</h2>
					<p>{tool.description}</p>
				</span>
			</a>
		</li>
	{/each}
</ul>

<section class="more" aria-labelledby="more-title">
	<h2 id="more-title">Other categories</h2>
	<ul>
		{#each others as c (c.id)}
			<li><a href={resolve('/category/[id]', { id: c.id }) + '/'}>{categoryIntro[c.id].title}</a></li>
		{/each}
	</ul>
</section>

<style>
	.list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tool {
		display: flex;
		align-items: flex-start;
		gap: 16px;
		height: 100%;
		padding: 20px 22px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		color: inherit;
		transition: border-color 0.15s ease;
	}
	.tool:hover {
		border-color: var(--line-strong);
	}
	.text {
		min-width: 0;
	}
	.tool h2 {
		margin: 0;
		font-size: 16.5px;
		font-weight: 600;
		letter-spacing: -0.005em;
	}
	.tool p {
		margin: 6px 0 0;
		font-size: 14.5px;
		line-height: 1.6;
		color: var(--muted);
	}
	.more {
		margin-top: 56px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}
	.more h2 {
		margin: 0 0 12px;
		font-size: 17px;
		font-weight: 600;
	}
	.more ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.more a {
		display: inline-block;
		padding: 7px 14px;
		border: 1px solid var(--line);
		border-radius: 999px;
		font-size: 14px;
		color: var(--text);
	}
	.more a:hover {
		background: var(--hover);
	}
	@media (max-width: 640px) {
		.list {
			grid-template-columns: 1fr;
		}
	}
</style>
