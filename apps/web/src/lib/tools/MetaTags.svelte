<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { metaTags, type MetaOptions } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	const empty = {
		title: '',
		description: '',
		url: '',
		image: '',
		imageAlt: '',
		siteName: '',
		type: 'website',
		locale: 'en_US',
		twitterCard: 'summary_large_image',
		twitterSite: '',
		themeColor: '',
		author: '',
		noindex: false
	} as const;
	let o = $state<Required<Omit<MetaOptions, 'noindex'>> & { noindex: boolean }>({
		title: '',
		description: '',
		url: '',
		image: '',
		imageAlt: '',
		siteName: '',
		type: 'website',
		locale: 'en_US',
		twitterCard: 'summary_large_image',
		twitterSite: '',
		themeColor: '',
		author: '',
		noindex: false
	});

	const output = $derived(metaTags(o));
	const host = $derived.by(() => {
		try {
			return o.url ? new URL(o.url).host : 'example.com';
		} catch {
			return o.url;
		}
	});

	const len = (s: string) => [...s].length;

	let view = $state<'preview' | 'html'>('preview');
	let imageFailed = $state(false);
	$effect(() => {
		void o.image;
		imageFailed = false;
	});

	const tags = $derived((output.match(/<(meta|link|title)\b/g) ?? []).length);
	const warnings = $derived([len(o.title) > 60 && 'title', len(o.description) > 160 && 'description'].filter(Boolean) as string[]);

	function sample() {
		o = {
			...o,
			title: 'Pricing · Acme',
			description: 'Simple plans for teams of every size. Start free, upgrade when you need more seats, and cancel any time.',
			url: 'https://example.com/pricing',
			imageAlt: 'The Acme logo on a dark background',
			siteName: 'Acme',
			twitterSite: '@acme',
			themeColor: '#111111'
		};
	}
	const clear = () => (o = { ...empty });
	const filled = $derived(Object.entries(o).some(([k, v]) => v !== (empty as Record<string, unknown>)[k]));
</script>

<GeneratorWorkspace
	id="meta"
	name="Meta tag generator"
	{output}
	lang="html"
	fileName="meta-tags.html"
	mime="text/html"
	outputLabel="HTML for head"
	okLabel="{tags} {tags === 1 ? 'tag' : 'tags'}"
	idleLabel="Fill in the page details"
	sideWidth={400}
	sideLabel="Page details"
	showBody={view === 'preview'}
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={sample} title="Fill the form with an example page">Sample</button>
		<button type="button" class="ws-mb" onclick={clear} disabled={!filled} title="Empty every field">Clear</button>
	{/snippet}

	{#snippet side()}
		<section class="side-section form" aria-labelledby="meta-form">
			<h2 id="meta-form">Page details</h2>
			<div class="side-field">
				<div class="label-row">
					<label class="lbl" for="m-title">Title</label>
					<span class="count" class:warn={len(o.title) > 60}>{len(o.title)} / 60</span>
				</div>
				<input id="m-title" class="input" bind:value={o.title} placeholder="Pricing · Acme" />
			</div>
			<div class="side-field">
				<div class="label-row">
					<label class="lbl" for="m-desc">Description</label>
					<span class="count" class:warn={len(o.description) > 160}>{len(o.description)} / 160</span>
				</div>
				<textarea id="m-desc" class="input area" bind:value={o.description} rows="3" placeholder="One or two sentences that make someone want to click."></textarea>
			</div>
			<div class="side-field">
				<label class="lbl" for="m-url">Canonical URL</label>
				<input id="m-url" class="input" type="url" bind:value={o.url} placeholder="https://example.com/pricing" />
			</div>
			<div class="two">
				<div class="side-field">
					<label class="lbl" for="m-img">Share image URL</label>
					<input id="m-img" class="input" type="url" bind:value={o.image} placeholder="https://example.com/og.png" />
					<span class="help">1200 × 630 works everywhere.</span>
				</div>
				<div class="side-field">
					<label class="lbl" for="m-alt">Image description</label>
					<input id="m-alt" class="input" bind:value={o.imageAlt} placeholder="For screen readers" />
				</div>
			</div>
			<div class="two">
				<div class="side-field">
					<label class="lbl" for="m-site">Site name</label>
					<input id="m-site" class="input" bind:value={o.siteName} placeholder="Acme" />
				</div>
				<div class="side-field">
					<label class="lbl" for="m-type">Type</label>
					<Dropdown
						id="m-type"
						variant="field"
						label="Type"
						bind:value={o.type}
						options={[
							{ value: 'website', label: 'website' },
							{ value: 'article', label: 'article' },
							{ value: 'product', label: 'product' },
							{ value: 'profile', label: 'profile' }
						]}
					/>
				</div>
			</div>
			<div class="two">
				<div class="side-field">
					<label class="lbl" for="m-card">X card</label>
					<Dropdown
						id="m-card"
						variant="field"
						label="X card"
						bind:value={o.twitterCard}
						options={[
							{ value: 'summary_large_image', label: 'Large image' },
							{ value: 'summary', label: 'Small square' }
						]}
					/>
				</div>
				<div class="side-field">
					<label class="lbl" for="m-handle">X account</label>
					<input id="m-handle" class="input" bind:value={o.twitterSite} placeholder="@acme" />
				</div>
			</div>
			<div class="two">
				<div class="side-field">
					<label class="lbl" for="m-locale">Locale</label>
					<input id="m-locale" class="input" bind:value={o.locale} placeholder="en_US" />
				</div>
				<div class="side-field">
					<label class="lbl" for="m-theme">Theme color</label>
					<input id="m-theme" class="input" bind:value={o.themeColor} placeholder="#111111" />
				</div>
			</div>
			<div class="side-field">
				<label class="lbl" for="m-author">Author</label>
				<input id="m-author" class="input" bind:value={o.author} placeholder="Optional" />
			</div>
			<label class="switch"><input type="checkbox" bind:checked={o.noindex} /> Keep out of search results (noindex)</label>
		</section>
	{/snippet}

	{#snippet outputTools()}
		<span class="push"></span>
		<Segmented label="Output view" size="sm" bind:value={view} options={[{ value: 'preview', label: 'Preview' }, { value: 'html', label: 'HTML' }]} />
	{/snippet}

	{#snippet outputBody()}
		<div class="previews">
			<p class="cap">Search result <span>approximate</span></p>
			<div class="serp">
				<span class="serp-host">{host}</span>
				<span class="serp-title">{o.title || 'Page title'}</span>
				<span class="serp-desc">{o.description || 'The description shows here, cut off around 160 characters.'}</span>
			</div>
			<p class="cap">Link preview <span>Facebook, LinkedIn, Slack, X</span></p>
			<div class="social">
				{#if o.image}
					<img src={o.image} alt="" referrerpolicy="no-referrer" onerror={() => (imageFailed = true)} class:hidden={imageFailed} />
					{#if imageFailed}<div class="noimg">The image couldn’t be loaded from that URL</div>{/if}
				{:else}
					<div class="noimg">No share image</div>
				{/if}
				<div class="social-text">
					<span class="social-host">{host}</span>
					<strong>{o.title || 'Page title'}</strong>
					{#if o.description}<span class="social-desc">{o.description}</span>{/if}
				</div>
			</div>
</div>
	{/snippet}

	{#snippet status()}
		{#if warnings.length}<span class="ws-note warn">Long {warnings.join(' and ')}: search engines cut it off</span>{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Search engines often rewrite titles and descriptions, so the limits shown are guides, not rules: past roughly 60 and
		160 characters, Google cuts the text off. Facebook, LinkedIn, Slack and Discord read the Open Graph tags; X reads its
		own <code>twitter:</code> tags and falls back to Open Graph for anything missing, so the output doesn’t repeat them.
	</p>
	<p>
		The preview loads the share image straight from the URL you enter, without a referrer. Social sites cache what they
		fetch, so after changing tags use their debuggers to refresh it.
	</p>
	{/snippet}
</GeneratorWorkspace>

<style>
	.form {
		gap: 16px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.lbl {
		font-size: 12.5px;
		color: var(--muted);
	}
	.help {
		font-size: 12px;
		color: var(--faint);
	}
	.switch {
		font-size: 13.5px;
	}
	.push {
		margin-left: auto;
	}
	.cap {
		margin: 0 0 -12px;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.cap span {
		margin-left: 6px;
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
		color: var(--faint);
	}
	.hidden {
		display: none !important;
	}
	.warn {
		color: var(--danger);
	}
	.label-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.count {
		font-size: 12.5px;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.count.warn {
		color: var(--danger);
	}
	.area {
		height: auto;
		padding-top: 10px;
		padding-bottom: 10px;
		resize: vertical;
		line-height: 1.5;
	}
	/* The previews at a readable width, on the well like a page behind them. */
	.previews {
		display: flex;
		flex-direction: column;
		gap: 24px;
		max-width: 600px;
		margin: 0 auto;
		padding: 32px 24px;
	}
	.serp {
		padding: 18px 20px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
	.serp {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-family: arial, sans-serif;
	}
	.serp-host {
		font-size: 13px;
		color: var(--muted);
	}
	.serp-title {
		font-size: 19px;
		color: #1a0dab;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global([data-theme='dark']) .serp-title {
		color: #99c3ff;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .serp-title {
			color: #99c3ff;
		}
	}
	.serp-desc {
		font-size: 14px;
		line-height: 1.55;
		color: var(--muted);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.social {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
	}
	.social img,
	.noimg {
		display: block;
		width: 100%;
		aspect-ratio: 1.91 / 1;
		object-fit: cover;
		background: var(--well);
	}
	.noimg {
		display: grid;
		place-items: center;
		font-size: 13px;
		color: var(--faint);
	}
	.social-text {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 12px 14px;
		border-top: 1px solid var(--line);
		font-size: 14px;
	}
	.social-host {
		font-size: 12px;
		color: var(--faint);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.social-desc {
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
