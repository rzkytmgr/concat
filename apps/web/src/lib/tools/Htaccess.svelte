<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { htaccess, type HtaccessOptions } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';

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

	const rules = $derived(switches.filter(([k]) => o[k]).length + (o.www !== 'keep' ? 1 : 0) + (o.trailingSlash !== 'keep' ? 1 : 0));
	const moved = $derived(redirects.filter((r) => r.from.trim() && r.to.trim()).length);
	const pages = $derived([page404, page403].filter((p) => p.trim()).length);
	const summary = $derived(
		[`${rules} ${rules === 1 ? 'rule' : 'rules'}`, moved && `${moved} ${moved === 1 ? 'redirect' : 'redirects'}`, pages && `${pages} error ${pages === 1 ? 'page' : 'pages'}`].filter(Boolean).join(' · ')
	);
</script>

<GeneratorWorkspace
	id="ht"
	name="Apache .htaccess generator"
	{output}
	lang="apache"
	fileName=".htaccess"
	outputLabel="File"
	placeholder="Turn on a rule on the left to see it here"
	okLabel={summary}
	idleLabel="Turn on a rule"
	sideWidth={380}
	sideLabel="Rules and URLs"
>
	{#snippet side()}
		<section class="side-section" aria-labelledby="ht-rules">
			<h2 id="ht-rules">Rules</h2>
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

		<section class="side-section" aria-labelledby="ht-urls">
			<h2 id="ht-urls">URLs</h2>
			<div class="side-field">
				<label for="ht-www">www.</label>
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
			<div class="side-field">
				<label for="ht-slash">Trailing slash</label>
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
		</section>

		<section class="side-section" aria-labelledby="ht-pages">
			<h2 id="ht-pages">Error pages</h2>
			<div class="two">
				<label class="side-field">
					<span>404 page</span>
					<input id="ht-404" class="ws-input" bind:value={page404} placeholder="/404.html" spellcheck="false" />
				</label>
				<label class="side-field">
					<span>403 page</span>
					<input id="ht-403" class="ws-input" bind:value={page403} placeholder="/403.html" spellcheck="false" />
				</label>
			</div>
		</section>

		<section class="side-section" aria-labelledby="ht-redirects">
			<h2 id="ht-redirects">Redirects</h2>
			{#each redirects as r, i (i)}
				<div class="redirect">
					<input class="ws-input from" bind:value={r.from} placeholder="/old-page" aria-label="Redirect {i + 1} from" spellcheck="false" />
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
					<button type="button" class="ws-link remove" onclick={() => redirects.splice(i, 1)} aria-label="Remove redirect {i + 1}">✕</button>
					<span class="arrow" aria-hidden="true">→</span>
					<input class="ws-input to" bind:value={r.to} placeholder="https://example.com/new-page" aria-label="Redirect {i + 1} to" spellcheck="false" />
				</div>
			{/each}
			<button type="button" class="btn add" onclick={() => redirects.push({ from: '', to: '', code: 301 })}>Add a redirect</button>
		</section>
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</GeneratorWorkspace>

<style>
	.opts {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.opts li {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 9px 0;
	}
	.opts li + li {
		border-top: 1px solid var(--line);
	}
	.opts .switch {
		font-size: 13.5px;
	}
	.opts span {
		padding-left: 46px;
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--faint);
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field input {
		width: 100%;
		min-width: 0;
	}
	/* As tall as the dropdowns beside them. */
	.side-field input,
	.redirect input {
		height: 40px;
		padding: 0 10px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	/* From, status and remove on one line; the new address under it. */
	.redirect {
		display: grid;
		grid-template-columns: 18px minmax(0, 1fr) 84px auto;
		grid-template-areas: 'from from code remove' 'arrow to to to';
		align-items: center;
		gap: 6px;
		padding-bottom: 10px;
		border-bottom: 1px dashed var(--line);
	}
	.from {
		grid-area: from;
		min-width: 0;
	}
	.code {
		grid-area: code;
	}
	.remove {
		grid-area: remove;
	}
	.arrow {
		grid-area: arrow;
		text-align: center;
		color: var(--faint);
	}
	.to {
		grid-area: to;
		min-width: 0;
	}
	.add {
		align-self: flex-start;
	}
</style>
