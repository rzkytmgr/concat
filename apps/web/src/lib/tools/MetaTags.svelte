<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { metaTags, type MetaOptions } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';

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
</script>

<div class="layout">
	<section class="card" aria-labelledby="meta-form">
		<div class="card-head"><h2 class="card-title" id="meta-form">Page details</h2></div>
		<div class="card-body form">
			<div class="field">
				<div class="label-row">
					<label class="field-label" for="m-title">Title</label>
					<span class="count" class:warn={len(o.title) > 60}>{len(o.title)} / 60</span>
				</div>
				<input id="m-title" class="input" bind:value={o.title} placeholder="Pricing · Acme" />
			</div>
			<div class="field">
				<div class="label-row">
					<label class="field-label" for="m-desc">Description</label>
					<span class="count" class:warn={len(o.description) > 160}>{len(o.description)} / 160</span>
				</div>
				<textarea id="m-desc" class="input area" bind:value={o.description} rows="3" placeholder="One or two sentences that make someone want to click."></textarea>
			</div>
			<div class="field">
				<label class="field-label" for="m-url">Canonical URL</label>
				<input id="m-url" class="input" type="url" bind:value={o.url} placeholder="https://example.com/pricing" />
			</div>
			<div class="two">
				<div class="field">
					<label class="field-label" for="m-img">Share image URL</label>
					<input id="m-img" class="input" type="url" bind:value={o.image} placeholder="https://example.com/og.png" />
					<span class="field-help">1200 × 630 works everywhere.</span>
				</div>
				<div class="field">
					<label class="field-label" for="m-alt">Image description</label>
					<input id="m-alt" class="input" bind:value={o.imageAlt} placeholder="For screen readers" />
				</div>
			</div>
			<div class="two">
				<div class="field">
					<label class="field-label" for="m-site">Site name</label>
					<input id="m-site" class="input" bind:value={o.siteName} placeholder="Acme" />
				</div>
				<div class="field">
					<label class="field-label" for="m-type">Type</label>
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
				<div class="field">
					<label class="field-label" for="m-card">X card</label>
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
				<div class="field">
					<label class="field-label" for="m-handle">X account</label>
					<input id="m-handle" class="input" bind:value={o.twitterSite} placeholder="@acme" />
				</div>
			</div>
			<div class="two">
				<div class="field">
					<label class="field-label" for="m-locale">Locale</label>
					<input id="m-locale" class="input" bind:value={o.locale} placeholder="en_US" />
				</div>
				<div class="field">
					<label class="field-label" for="m-theme">Theme color</label>
					<input id="m-theme" class="input" bind:value={o.themeColor} placeholder="#111111" />
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="m-author">Author</label>
				<input id="m-author" class="input" bind:value={o.author} placeholder="Optional" />
			</div>
			<label class="switch"><input type="checkbox" bind:checked={o.noindex} /> Keep out of search results (noindex)</label>
		</div>
	</section>

	<div class="side">
		<section class="card" aria-labelledby="meta-prev">
			<div class="card-head"><h2 class="card-title" id="meta-prev">Preview</h2><span class="hint">Approximate</span></div>
			<div class="card-body previews">
				<div class="serp">
					<span class="serp-host">{host}</span>
					<span class="serp-title">{o.title || 'Page title'}</span>
					<span class="serp-desc">{o.description || 'The description shows here, cut off around 160 characters.'}</span>
				</div>
				<div class="social">
					{#if o.image}
						<img src={o.image} alt="" referrerpolicy="no-referrer" />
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
		</section>
		<OutputCard id="meta-out" lang="html" title="HTML for <head>" value={output} rows={16} />
	</div>
</div>

<div class="notes">
	<p>
		Search engines often rewrite titles and descriptions, so the limits shown are guides, not rules: past roughly 60 and
		160 characters, Google cuts the text off. Facebook, LinkedIn, Slack and Discord read the Open Graph tags; X reads its
		own <code>twitter:</code> tags and falls back to Open Graph for anything missing, so the output doesn’t repeat them.
	</p>
	<p>
		The preview loads the share image straight from the URL you enter, without a referrer. Social sites cache what they
		fetch, so after changing tags use their debuggers to refresh it.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	h2 {
		margin: 0;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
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
	.side {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.previews {
		display: flex;
		flex-direction: column;
		gap: 24px;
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
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 640px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
