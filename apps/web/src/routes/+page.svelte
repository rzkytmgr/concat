<script lang="ts">
	import { categories, searchTools, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { getTool, type ToolMeta } from '@concat/core';
	import { prefs } from '#lib/prefs.svelte.js';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, SITE_NAME, SITE_TAGLINE, toolPath } from '#lib/site.js';

	const blurbs: Record<string, string> = {
		text: 'Cleanup and reshaping for plain text, plus notes and to-dos that stay in this browser.',
		encoding: 'Turn text into another representation and back again.',
		number: 'Number bases, byte order, a calculator, timestamps and time zones.',
		hash: 'Digests, keyed MACs, password encryption, and secrets you can hand out.',
		cipher: 'Puzzle and CTF ciphers. Fun to use, useless for real secrets.',
		generator: 'Placeholder text, fixtures and identifiers for development.',
		web: 'JSON, tables, and the small files and tags every site needs.',
		image: 'Convert, crop, watermark and sign images, clean their metadata, and work with color.',
		files: 'Pack and unpack archives, and merge, split or rearrange PDFs.',
		code: 'Make QR codes and barcodes, or read a QR code.'
	};

	const bySlug = (slugs: string[]) => slugs.map((s) => getTool(s)).filter((t): t is ToolMeta => !!t && t.status === 'ready');
	const favorites = $derived(bySlug(prefs.favorites));
	const recent = $derived(bySlug(prefs.recent).filter((t) => !prefs.favorites.includes(t.slug)).slice(0, 6));

	let query = $state('');
	let field: HTMLInputElement;

	const found = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return tools;
		const byCategory = categories.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id);
		const hits = new Set(searchTools(q, tools));
		return tools.filter((t) => hits.has(t) || byCategory.includes(t.category));
	});

	const sections = $derived(
		categories
			.map((c) => ({ ...c, blurb: blurbs[c.id], items: found.filter((t) => t.category === c.id) }))
			.filter((c) => c.items.length > 0)
	);

	function onwindowkey(e: KeyboardEvent) {
		const typing = (e.target as HTMLElement).matches('input, textarea, select, [contenteditable]');
		const slash = e.key === '/' && !typing;
		const cmdK = e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey);
		if (!slash && !cmdK) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		field.focus();
		field.select();
	}

	function onfieldkey(e: KeyboardEvent) {
		if (e.key === 'Escape' && query) {
			e.stopPropagation();
			query = '';
		}
		if (e.key === 'Enter' && query) {
			const first = found.find((t) => t.status === 'ready');
			if (first) goto(resolve('/tools/[slug]', { slug: first.slug }) + '/');
		}
	}

	const ready = tools.filter((t) => t.status === 'ready').length;

	const homeJsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: SITE_NAME,
			description: SITE_TAGLINE,
			url: absolute('/'),
			inLanguage: 'en'
		},
		{
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			itemListElement: tools
				.filter((t) => t.status === 'ready')
				.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: absolute(toolPath(t.slug)) }))
		}
	];
</script>

<Seo
	title="{SITE_NAME}: free online tools that run in your browser"
	description="{ready} free tools for developers and everyday work: JSON, Base64, hashes, images, PDFs, QR codes and more. Everything runs in your browser."
	path="/"
	jsonLd={homeJsonLd}
/>

<header class="page-head">
	<h1>All tools</h1>
	<p class="lede">
		Clean up, convert, hash and encrypt text without sending it anywhere. Each tool runs inside this browser tab, so it's fine to
		paste tokens or config you would rather keep to yourself.
	</p>
</header>

<svelte:window onkeydowncapture={onwindowkey} />

<div class="filter">
	<label class="search">
		<span class="sr-only">Filter tools</span>
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
		<input
			bind:this={field}
			bind:value={query}
			onkeydown={onfieldkey}
			type="search"
			placeholder="Filter {ready} tools by name, purpose or format, e.g. “json”, “heic”, “password”"
			autocomplete="off"
			spellcheck="false"
			aria-controls="tool-list"
		/>
		{#if query}
			<button type="button" class="clear" onclick={() => ((query = ''), field.focus())} aria-label="Clear filter">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
			</button>
		{:else}
			<kbd aria-hidden="true">/</kbd>
		{/if}
	</label>
	<p class="keys" aria-live="polite">
		{#if query}
			<span>{found.length} {found.length === 1 ? 'tool matches' : 'tools match'} “{query.trim()}”</span>
			{#if found.length}<span><kbd>Enter</kbd> open the first one</span>{/if}
			<span><kbd>Esc</kbd> clear</span>
		{:else}
			<span class="count">{ready === tools.length ? `${tools.length} tools` : `${ready} of ${tools.length} tools ready`} in {categories.length} groups</span>
		{/if}
	</p>
</div>

{#snippet chips(list: ToolMeta[])}
	<ul class="chips">
		{#each list as tool (tool.slug)}
			<li>
				<a class="chip" href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
					<ToolIcon slug={tool.slug} category={tool.category} size="sm" />
					<span>{tool.name}</span>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#if !query && (favorites.length || recent.length)}
	<div class="mine">
		{#if favorites.length}
			<section class="shelf" aria-labelledby="shelf-fav">
				<div class="shelf-head">
					<h2 id="shelf-fav">
						<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>
						Favorites
					</h2>
				</div>
				{@render chips(favorites)}
			</section>
		{/if}
		{#if recent.length}
			<section class="shelf" aria-labelledby="shelf-recent">
				<div class="shelf-head">
					<h2 id="shelf-recent">
						<svg class="clock" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.6" /></svg>
						Recently used
					</h2>
					<button type="button" class="btn quiet sm" onclick={() => prefs.clearRecent()}>Clear</button>
				</div>
				{@render chips(recent)}
			</section>
		{/if}
	</div>
{/if}

<div id="tool-list">

{#each sections as section (section.id)}
	<section class="group" aria-labelledby="g-{section.id}">
		<div class="group-head">
			<h2 id="g-{section.id}"><a href={resolve('/category/[id]', { id: section.id }) + '/'}>{section.name}</a></h2>
			<p>{section.blurb}</p>
		</div>

		<ul class="grid">
			{#each section.items as tool (tool.slug)}
				{@const planned = tool.status === 'planned'}
				<li>
					<a class="tool" class:planned href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
						<div class="tool-top">
							<ToolIcon slug={tool.slug} category={tool.category} dim={planned} />
							{#if planned}<span class="pill">Planned</span>{/if}
						</div>
						<h3>{tool.name}</h3>
						<p title={tool.description}>{tool.description}</p>
						{#if !planned}
							<span class="open">
								Open
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 11.5l7-7M5.5 4.5h6v6" /></svg>
							</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</section>
{:else}
	<div class="empty">
		<p class="empty-title">No tool matches “{query.trim()}”</p>
		<p>Try a shorter word, or a format like “csv”, “png” or “base64”.</p>
		<button type="button" class="btn" onclick={() => ((query = ''), field.focus())}>Show all tools</button>
	</div>
{/each}
</div>

<style>
	.filter {
		position: sticky;
		top: var(--bar-h);
		z-index: 3;
		margin: -12px -16px 36px;
		padding: 12px 16px 10px;
		background: var(--canvas);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 52px;
		padding: 0 12px 0 18px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		cursor: text;
		transition:
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.search:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--accent-soft);
	}
	.search > svg {
		flex: none;
		width: 18px;
		height: 18px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		outline: none;
		font-size: 16px;
	}
	.search input::placeholder {
		color: var(--faint);
		opacity: 1;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.clear {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
	.clear:hover {
		background: var(--hover);
		color: var(--text);
	}
	.clear svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.7;
		stroke-linecap: round;
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 22px;
		height: 22px;
		padding: 0 6px;
		border: 1px solid var(--line);
		border-radius: 6px;
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--faint);
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 20px;
		min-height: 22px;
		margin: 10px 2px 0;
		font-size: 13.5px;
		color: var(--faint);
	}
	.keys span {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.mine {
		display: flex;
		flex-direction: column;
		gap: 22px;
		margin-bottom: 52px;
	}
	.shelf-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}
	.shelf-head h2 {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--font-sans);
		font-size: 14px;
		font-weight: 600;
		letter-spacing: 0;
		color: var(--muted);
	}
	.shelf-head svg {
		width: 15px;
		height: 15px;
		fill: #d4a017;
	}
	.shelf-head svg.clock {
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.shelf-head .btn {
		height: 28px;
		padding: 0 8px;
		font-size: 13px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		height: 40px;
		padding: 0 14px 0 7px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-size: 14px;
		font-weight: 500;
		transition: border-color 0.12s ease;
	}
	.chip:hover {
		border-color: var(--line-strong);
	}
	.chip :global(.tile) {
		border-radius: 999px;
	}
	.empty {
		padding: 48px 24px;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		text-align: center;
		color: var(--muted);
	}
	.empty p {
		margin: 0 0 6px;
		font-size: 14.5px;
	}
	.empty .empty-title {
		font-size: 17px;
		font-weight: 600;
		color: var(--text);
	}
	.empty .btn {
		margin-top: 14px;
	}
	@media (max-width: 960px) {
		.filter {
			margin: -8px -20px 28px;
			padding: 8px 20px 8px;
		}
		.search input {
			font-size: 15px;
		}
		.search kbd {
			display: none;
		}
	}

	.group + .group {
		margin-top: 56px;
	}
	.group-head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin-bottom: 18px;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--line);
	}
	h2 a {
		color: inherit;
	}
	h2 a:hover {
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 4px;
	}
	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 24px;
		font-weight: 500;
		letter-spacing: -0.01em;
	}
	.group-head p {
		margin: 0;
		font-size: 14.5px;
		color: var(--muted);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.grid {
		align-items: start;
	}

	.tool {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 260px;
		padding: 22px 22px 20px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		transition:
			border-color 0.15s ease,
			transform 0.15s ease;
	}
	.tool:hover {
		border-color: var(--line-strong);
	}
	.tool:hover .open {
		color: var(--accent-ink);
	}
	.tool:hover .open svg {
		transform: translate(2px, -2px);
	}
	.tool-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		margin-bottom: 18px;
	}
	h3 {
		margin: 0;
		overflow: hidden;
		font-size: 16.5px;
		font-weight: 600;
		letter-spacing: -0.005em;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tool > * {
		flex: none;
	}
	.tool p {
		display: -webkit-box;
		margin: 6px 0 0;
		overflow: hidden;
		font-size: 14.5px;
		line-height: 1.6;
		color: var(--muted);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
	.open {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: auto;
		padding-top: 18px;
		font-size: 14px;
		font-weight: 550;
		color: var(--text);
		transition: color 0.15s ease;
	}
	.open svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.15s ease;
	}

	.tool.planned {
		border-style: dashed;
		background: transparent;
	}
	.tool.planned h3 {
		color: var(--muted);
		font-weight: 550;
	}
	.pill {
		padding: 2px 9px;
		border-radius: 999px;
		background: var(--hover);
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
	}

	@media (max-width: 640px) {
		.count {
			margin-left: 0;
		}
		.keys span:not(.count) {
			display: none;
		}
		.group + .group {
			margin-top: 44px;
		}
		.grid {
			grid-template-columns: 1fr;
			gap: 12px;
		}
		.tool {
			padding: 18px;
		}
	}
</style>
