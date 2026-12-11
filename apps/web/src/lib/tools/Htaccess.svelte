<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { htaccess, type HtaccessOptions } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';

	let o = $state<Required<Omit<HtaccessOptions, 'redirects' | 'errorPages'>>>({
		https: true,
		www: 'keep',
		trailingSlash: 'keep',
		spaFallback: false,
		compression: true,
		caching: true,
		securityHeaders: true,
		hsts: false,
		noIndexes: true,
		blockDotfiles: true,
		corsFonts: false
	});
	let redirects = $state<{ from: string; to: string; code: 301 | 302 }[]>([{ from: '', to: '', code: 301 }]);
	let page404 = $state('');
	let page403 = $state('');

	const output = $derived(
		htaccess({
			...o,
			redirects,
			errorPages: [
				{ code: 404, path: page404 },
				{ code: 403, path: page403 }
			]
		})
	);

	type Flag = { [K in keyof typeof o]: (typeof o)[K] extends boolean ? K : never }[keyof typeof o];
	const switches: [Flag, string, string][] = [
		['https', 'Force HTTPS', 'Redirect http:// to https:// with a 301.'],
		['spaFallback', 'Single-page app fallback', 'Serve index.html for any path that isn’t a real file.'],
		['noIndexes', 'Hide folder listings', 'No auto-generated index of files in a folder.'],
		['blockDotfiles', 'Block hidden files', '.env, .git and friends return 403. .well-known stays open.'],
		['securityHeaders', 'Security headers', 'nosniff, SAMEORIGIN framing, a referrer policy, no camera/mic/location.'],
		['hsts', 'HSTS', 'Browsers refuse plain HTTP for a year. Turn on once HTTPS is solid.'],
		['compression', 'Compression', 'gzip text, JSON, JavaScript and SVG with mod_deflate.'],
		['caching', 'Browser caching', 'Long expiry for assets, none for HTML.'],
		['corsFonts', 'Fonts from other sites', 'Allow cross-origin loading of web fonts.']
	];
</script>

<div class="layout">
	<div class="col">
		<section class="card" aria-labelledby="ht-rules">
			<div class="card-head"><h2 class="card-title" id="ht-rules">Rules</h2></div>
			<ul class="opts">
				{#each switches as [key, name, help] (key)}
					<li>
						<label class="switch">
							<input type="checkbox" bind:checked={o[key]} />
							{name}
						</label>
						<span>{help}</span>
					</li>
				{/each}
			</ul>
		</section>

		<section class="card" aria-labelledby="ht-urls">
			<div class="card-head"><h2 class="card-title" id="ht-urls">URLs</h2></div>
			<div class="card-body form">
				<div class="two">
					<div class="field">
						<label class="field-label" for="ht-www">www.</label>
						<Dropdown
							id="ht-www"
							variant="field"
							label="www."
							bind:value={o.www}
							options={[
								{ value: 'keep', label: 'Leave as is' },
								{ value: 'remove', label: 'Remove', note: 'www.example.com → example.com' },
								{ value: 'add', label: 'Add', note: 'example.com → www.example.com' }
							]}
						/>
					</div>
					<div class="field">
						<label class="field-label" for="ht-slash">Trailing slash</label>
						<Dropdown
							id="ht-slash"
							variant="field"
							label="Trailing slash"
							bind:value={o.trailingSlash}
							options={[
								{ value: 'keep', label: 'Leave as is' },
								{ value: 'remove', label: 'Remove', note: '/about/ → /about' },
								{ value: 'add', label: 'Add', note: '/about → /about/' }
							]}
						/>
					</div>
				</div>
				<div class="two">
					<div class="field">
						<label class="field-label" for="ht-404">404 page</label>
						<input id="ht-404" class="input is-data" bind:value={page404} placeholder="/404.html" />
					</div>
					<div class="field">
						<label class="field-label" for="ht-403">403 page</label>
						<input id="ht-403" class="input is-data" bind:value={page403} placeholder="/403.html" />
					</div>
				</div>
				<div class="field">
					<span class="field-label">Redirects</span>
					{#each redirects as r, i (i)}
						<div class="redirect">
							<input class="input is-data" bind:value={r.from} placeholder="/old-page" aria-label="Redirect {i + 1} from" />
							<span aria-hidden="true">→</span>
							<input class="input is-data" bind:value={r.to} placeholder="https://example.com/new-page" aria-label="Redirect {i + 1} to" />
							<div class="code">
								<Dropdown
									variant="field"
									label="Redirect {i + 1} status"
									bind:value={r.code}
									options={[
										{ value: 301, label: '301', note: 'Moved for good' },
										{ value: 302, label: '302', note: 'Temporary' }
									]}
								/>
							</div>
							<button type="button" class="btn quiet" onclick={() => redirects.splice(i, 1)} aria-label="Remove redirect {i + 1}">✕</button>
						</div>
					{/each}
					<button type="button" class="btn add" onclick={() => redirects.push({ from: '', to: '', code: 301 })}>Add a redirect</button>
				</div>
			</div>
		</section>
	</div>

	<div class="side">
		<OutputCard id="ht-out" lang="apache" title=".htaccess" value={output} filename=".htaccess" rows={24} placeholder="Turn on a rule to see it here" />
	</div>
</div>

<div class="notes">
	<p>
		.htaccess works on Apache (and LiteSpeed) when the host allows overrides with <code>AllowOverride</code>. Each block
		is wrapped in <code>&lt;IfModule&gt;</code>, so a missing module skips the block instead of returning a 500 error.
		Nginx, Caddy, Netlify and Vercel ignore this file and have their own config.
	</p>
	<p>
		Redirects use the <code>Redirect</code> directive, which matches the start of the path: <code>/blog</code> also
		moves <code>/blog/post</code> to <code>…/post</code> under the new address. Use 302 while you are still testing,
		because browsers cache a 301 for a long time.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.side {
		position: sticky;
		top: calc(var(--bar-h) + 20px);
	}
	h2 {
		margin: 0;
	}
	.opts {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.opts li {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 24px;
	}
	.opts li + li {
		border-top: 1px solid var(--line);
	}
	.opts span {
		padding-left: 46px;
		font-size: 13px;
		color: var(--faint);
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
	.redirect {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.4fr) 76px auto;
		align-items: center;
		gap: 8px;
		margin-bottom: 8px;
		color: var(--faint);
	}
	.add {
		align-self: flex-start;
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.side {
			position: static;
		}
	}
	@media (max-width: 640px) {
		.two {
			grid-template-columns: 1fr;
		}
		.redirect {
			grid-template-columns: 1fr auto;
		}
		.redirect span {
			display: none;
		}
	}
</style>
