<script lang="ts">
	import { categories, searchTools, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { getTool, type ToolMeta } from '@concat/core';
	import { prefs } from '#lib/prefs.svelte.js';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import ToolGrid from '#lib/components/ToolGrid.svelte';
	import BrandMark from '#lib/components/BrandMark.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, categoryGlyph, SITE_NAME, SITE_TAGLINE, toolPath } from '#lib/site.js';

	const bySlug = (slugs: string[]) => slugs.map((s) => getTool(s)).filter((t): t is ToolMeta => !!t && t.status === 'ready');
	const recent = $derived(bySlug(prefs.recent).slice(0, 6));

	let query = $state('');
	let field: HTMLInputElement;
	let heroTitle: HTMLHeadingElement;

	// Category strip: one line that scrolls sideways. The arrow buttons show only when there
	// is more to see in that direction.
	let catStrip: HTMLElement;
	let canLeft = $state(false);
	let canRight = $state(false);

	function measureStrip() {
		if (!catStrip) return;
		const { scrollLeft, scrollWidth, clientWidth } = catStrip;
		canLeft = scrollLeft > 2;
		canRight = scrollLeft + clientWidth < scrollWidth - 2;
	}

	function nudgeStrip(direction: 1 | -1) {
		catStrip.scrollBy({ left: direction * catStrip.clientWidth * 0.7, behavior: 'smooth' });
	}
	let glowFrame = 0;

	// Moves the headline's faded spot toward the mouse. Coordinates are relative to the
	// headline box and clamped a little past its edges, so the fade still leans the right way
	// when the cursor is elsewhere in the hero. Touch and pen keep the resting position.
	function trackGlow(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		const { clientX, clientY } = event;
		cancelAnimationFrame(glowFrame);
		glowFrame = requestAnimationFrame(() => {
			const box = heroTitle.getBoundingClientRect();
			const clamp = (n: number) => Math.min(115, Math.max(-15, n));
			heroTitle.style.setProperty('--glow-x', `${clamp(((clientX - box.left) / box.width) * 100)}%`);
			heroTitle.style.setProperty('--glow-y', `${clamp(((clientY - box.top) / box.height) * 100)}%`);
		});
	}

	function resetGlow() {
		cancelAnimationFrame(glowFrame);
		heroTitle.style.removeProperty('--glow-x');
		heroTitle.style.removeProperty('--glow-y');
	}

	const found = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return tools;
		const byCategory = categories.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id);
		const hits = new Set(searchTools(q, tools));
		return tools.filter((t) => hits.has(t) || byCategory.includes(t.category));
	});

	// Categories picked in the strip. Empty means every category; otherwise only tools in a
	// picked category are shown. Combined with the search query.
	let picked = $state<string[]>([]);
	const togglePick = (id: string) => (picked = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
	const shown = $derived(picked.length ? found.filter((t) => picked.includes(t.category)) : found);
	const filtered = $derived(picked.length > 0 || query.trim() !== '');

	$effect(() => {
		void found;
		measureStrip();
	});

	// One flat list for the grid, still ordered by category so related tools sit together.
	const ordered = $derived(categories.flatMap((c) => shown.filter((t) => t.category === c.id)));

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
			const first = ordered.find((t) => t.status === 'ready');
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

<section class="hero" aria-labelledby="hero-title" onpointermove={trackGlow} onpointerleave={resetGlow}>
	<p class="eyebrow">
		<BrandMark size={32} />
		<span>concat</span>
	</p>
	<h1 id="hero-title" bind:this={heroTitle}>Everything works<br />in your browser</h1>
	<p class="lede">
		Everything runs directly in your browser, keeping your files and data on your device. No uploads, no hassle, just tools
		ready to use.
	</p>
	<div class="filter">
		<label class="search">
			<span class="sr-only">Filter tools</span>
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
			<input
				bind:this={field}
				bind:value={query}
				onkeydown={onfieldkey}
				type="search"
				placeholder="Search {ready} tools, e.g. “json”, “heic”"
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
		{#if query}
			<p class="keys" aria-live="polite">
				<span>{shown.length} {shown.length === 1 ? 'tool matches' : 'tools match'} “{query.trim()}”</span>
				{#if shown.length}<span><kbd>Enter</kbd> open the first one</span>{/if}
				<span><kbd>Esc</kbd> clear</span>
			</p>
		{/if}
	</div>

	{#if recent.length}
		<div class="quick" role="group" aria-label="Recently used">
			<span class="quick-label">Recently used</span>
			{@render chips(recent)}
			<button type="button" class="quick-clear" onclick={() => prefs.clearRecent()}>Clear</button>
		</div>
	{/if}
</section>

<div class="list-head" id="all-tools">
	<h2 aria-live="polite">{filtered ? `${shown.length} ${shown.length === 1 ? 'tool' : 'tools'}` : `All ${ready} tools`}</h2>
</div>


<div class="cat-bar" class:fade-left={canLeft} class:fade-right={canRight}>
	<div class="cat-strip" role="group" aria-label="Filter by category" bind:this={catStrip} onscroll={measureStrip}>
		<button type="button" class="chip all" aria-pressed={picked.length === 0} onclick={() => (picked = [])}>All</button>
		{#each categories as c (c.id)}
			{@const n = found.filter((t) => t.category === c.id).length}
			{@const on = picked.includes(c.id)}
			<button type="button" class="chip" aria-pressed={on} disabled={!n && !on} aria-controls="tool-list" onclick={() => togglePick(c.id)}>
				<ToolIcon slug={categoryGlyph[c.id]} category={c.id} size="sm" dim={!n} />
				{c.name}
				<span class="chip-count">{n}</span>
			</button>
		{/each}
	</div>
	{#if canLeft}
		<button type="button" class="cat-nav prev" aria-label="Scroll categories left" onclick={() => nudgeStrip(-1)}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
		</button>
	{/if}
	{#if canRight}
		<button type="button" class="cat-nav next" aria-label="Scroll categories right" onclick={() => nudgeStrip(1)}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
		</button>
	{/if}
</div>

<svelte:window onkeydowncapture={onwindowkey} onresize={measureStrip} />

{#snippet chips(list: ToolMeta[])}
	{#each list as tool (tool.slug)}
		<a class="chip" href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>
			<ToolIcon slug={tool.slug} category={tool.category} size="sm" />
			{tool.name}
		</a>
	{/each}
{/snippet}

{#if ordered.length}
	<ToolGrid id="tool-list" tools={ordered} />
{:else}
	<div class="card empty">
		{#if query}
			<p class="empty-title">No tool matches “{query.trim()}”{picked.length ? ' in the picked categories' : ''}</p>
			<p>Try a shorter word, or a format like “csv”, “png” or “base64”.</p>
		{:else}
			<p class="empty-title">No tools in the picked categories</p>
		{/if}
		<button type="button" class="btn" onclick={() => ((query = ''), (picked = []), field.focus())}>Show all tools</button>
	</div>
{/if}

<style>
	/* One vertical rhythm for the hero: small steps inside a group, large steps between groups. */
	.hero {
		--gap-s: 14px;
		--gap-m: 24px;
		--gap-l: 32px;
		--gap-xl: 56px;
		position: relative;
		isolation: isolate;
		padding: var(--gap-xl) 0 80px;
		text-align: center;
	}
	/* Faint line grid behind the hero, spanning the window and fading out at the edges. */
	.hero::before {
		content: '';
		position: absolute;
		z-index: -1;
		/* Reaches up past the content padding and under the navbar, which is clear at the top. */
		inset: calc(-48px - var(--bar-full)) -100vmax 0;
		--grid: color-mix(in srgb, var(--line) 50%, transparent);
		background-image:
			linear-gradient(to right, var(--grid) 1px, transparent 1px),
			linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
		background-size: 40px 40px;
		background-position: center top;
		/* Sized in px: the layer is far wider than the window, so percentages would barely fade. */
		mask-image: radial-gradient(ellipse 760px 580px at 50% calc(280px + var(--bar-full)), rgb(0 0 0 / 0.8) 20%, transparent 100%);
	}
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font-size: 20px;
		font-weight: 650;
		letter-spacing: -0.01em;
	}
	/*
	 * Both lines share one solid colour; a radial gradient clipped to the text washes out the
	 * middle of the second line. fit-content makes the gradient's percentages follow the text,
	 * not the full column, so the fade sits on the words at every width.
	 */
	.hero h1 {
		width: fit-content;
		margin: var(--gap-m) auto 0;
		padding-bottom: 0.08em;
		font-family: var(--font-hero);
		font-size: clamp(38px, 6.4vw, 68px);
		font-weight: 800;
		letter-spacing: -0.035em;
		word-spacing: 0.04em;
		line-height: 1.04;
		color: var(--text);
		background: radial-gradient(
			ellipse 40% 46% at var(--glow-x) var(--glow-y),
			color-mix(in srgb, var(--text) 62%, transparent) 0%,
			color-mix(in srgb, var(--text) 84%, transparent) 50%,
			var(--text) 100%
		);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
		transition:
			--glow-x 0.35s ease-out,
			--glow-y 0.35s ease-out;
	}
	@media (prefers-reduced-motion: reduce) {
		.hero h1 {
			transition: none;
		}
	}
	.hero .lede {
		max-width: 60ch;
		margin: var(--gap-m) auto 0;
		font-size: 17px;
		line-height: 1.65;
		color: var(--muted);
	}
	.list-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 12px;
		padding-top: 8px;
		scroll-margin-top: calc(var(--bar-h) + 16px);
	}
	.list-head h2 {
		margin: 0;
		font-family: var(--font-sans);
		font-size: 15px;
		font-weight: 600;
		color: var(--muted);
	}
	.filter {
		position: relative;
		max-width: 600px;
		margin: var(--gap-l) auto 0;
		text-align: left;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 52px;
		padding: 0 12px 0 18px;
		border: 1px solid var(--line);
		border-radius: 14px;
		background: var(--card);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 6px 20px -8px rgb(0 0 0 / 0.12);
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
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 8px 20px;
		margin: 12px 0 0;
		font-size: 13.5px;
		color: var(--faint);
	}
	.keys span {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}

	.quick {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 8px;
		max-width: 920px;
		/* Leaves room for the match hint that hangs under the search. */
		margin: 48px auto 0;
	}
	.quick-label {
		margin-right: 2px;
		font-size: 13px;
		font-weight: 500;
		color: var(--faint);
	}
	.chip {
		flex: none;
		display: inline-flex;
		font: inherit;
		cursor: pointer;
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
		transition:
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.chip :global(.tile) {
		border-radius: 999px;
	}
	.chip:hover {
		border-color: var(--line-strong);
	}
	.chip-count {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--faint);
	}
	.chip:disabled {
		color: var(--faint);
		cursor: default;
	}
	.chip:disabled:hover {
		border-color: var(--line);
	}
	.chip.all {
		padding: 0 16px;
	}
	/* Picked: inverted, like the primary button, so the active filters read at a glance. */
	.chip[aria-pressed='true'] {
		border-color: var(--text);
		background: var(--text);
		color: var(--card);
	}
	/* The icon tile follows the chip's inverted colours. */
	.chip[aria-pressed='true'] :global(.tile) {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--card) 30%, transparent);
		color: var(--card);
	}
	.chip[aria-pressed='true'] .chip-count {
		color: color-mix(in srgb, var(--card) 65%, transparent);
	}
	.chip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.quick-clear {
		height: 28px;
		padding: 0 8px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		font: inherit;
		font-size: 13px;
		color: var(--faint);
		cursor: pointer;
	}
	.quick-clear:hover {
		background: var(--hover);
		color: var(--text);
	}

	/* Categories: one sideways-scrolling line, faded at whichever edge has more to show. */
	.cat-bar {
		--fade-l: 0px;
		--fade-r: 0px;
		position: relative;
		margin-bottom: 28px;
	}
	.cat-bar.fade-left {
		--fade-l: 72px;
	}
	.cat-bar.fade-right {
		--fade-r: 72px;
	}
	.cat-strip {
		display: flex;
		gap: 8px;
		padding: 2px 0;
		overflow-x: auto;
		scrollbar-width: none;
		mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
	}
	.cat-strip::-webkit-scrollbar {
		display: none;
	}
	.cat-nav {
		position: absolute;
		top: 50%;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		box-shadow: 0 2px 8px -2px rgb(0 0 0 / 0.18);
		color: var(--text);
		cursor: pointer;
		transform: translateY(-50%);
		transition: border-color 0.12s ease;
	}
	.cat-nav:hover {
		border-color: var(--line-strong);
	}
	.cat-nav.prev {
		left: -4px;
	}
	.cat-nav.next {
		right: -4px;
	}
	.cat-nav svg {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.empty {
		padding: 40px 24px;
		text-align: center;
	}
	.empty p {
		margin: 0 0 6px;
		color: var(--muted);
	}
	.empty .empty-title {
		font-size: 16px;
		font-weight: 600;
		color: var(--text);
	}
	.empty .btn {
		margin-top: 14px;
	}

	@media (max-width: 640px) {
		.hero {
			--gap-m: 20px;
			--gap-l: 28px;
			--gap-xl: 40px;
			padding: 24px 0 56px;
		}
		.hero .lede {
			font-size: 16px;
		}
		/* Recent and categories each become one swipeable line running edge to edge. */
		.quick {
			flex-wrap: nowrap;
			justify-content: flex-start;
			max-width: none;
			margin: 44px -20px 0;
			padding: 0 20px;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.quick::-webkit-scrollbar {
			display: none;
		}
		.quick-label,
		.quick-clear {
			flex: none;
		}
		.cat-bar {
			margin: 0 -20px 24px;
		}
		.cat-strip {
			padding: 2px 20px;
		}
		/* Swiping does the job on touch screens. */
		.cat-nav {
			display: none;
		}
		/* No hardware keyboard to press "/" on most phones. */
		.search kbd {
			display: none;
		}
	}
</style>
