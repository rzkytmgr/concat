<script lang="ts">
	import { parseUrl, withParams, TRACKING_PARAMS } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';

	let input = $state('');
	let params = $state<[string, string][]>([]);
	let hash = $state('');
	let lastHref = '';

	const parsed = $derived.by(() => {
		if (!input.trim()) return null;
		try {
			return { ok: true as const, u: parseUrl(input) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	});
	const u = $derived(parsed?.ok ? parsed.u : null);

	$effect(() => {
		if (u && u.href !== lastHref) {
			params = u.params.map(([k, v]) => [k, v]);
			hash = u.hash;
			lastHref = u.href;
		}
	});

	const rebuilt = $derived(u ? withParams(u.href, params, hash) : '');
	const changed = $derived(!!u && rebuilt !== u.href);
	const trackers = $derived(params.filter(([k]) => TRACKING_PARAMS.test(k)).length);

	function apply() {
		input = rebuilt;
	}
	function stripTracking() {
		params = params.filter(([k]) => !TRACKING_PARAMS.test(k));
	}

	const parts = $derived(
		u
			? ([
					['Scheme', u.protocol.replace(/:$/, '')],
					['Username', u.username],
					['Password', u.password ? '•'.repeat(Math.min(u.password.length, 12)) : ''],
					['Host', u.hostname + (u.idn ? `  (written as ${u.idn})` : '')],
					['Port', u.port ? `${u.port}${u.defaultPort ? ' (the default)' : ''}` : ''],
					['Path', u.pathname],
					['Origin', u.origin]
				].filter(([, v]) => v) as [string, string][])
			: []
	);

	const SAMPLE = 'https://shop.example.com:8443/products/caf%C3%A9-mug?color=blue&size=M&utm_source=newsletter&utm_campaign=spring&fbclid=abc123#reviews';
	let copied = $state(false);
	async function copyUrl() {
		if (!rebuilt) return;
		try {
			await navigator.clipboard.writeText(rebuilt);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
</script>

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="URL parser">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={copyUrl} disabled={!rebuilt} title="Copy the {changed ? 'edited' : 'normalized'} URL">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy URL'}</span>
			</button>
			<button type="button" class="ws-mb" onclick={apply} disabled={!changed} title="Put the edited URL in the field above">Use edited URL</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={stripTracking} disabled={!trackers} title="Drop utm_*, fbclid, gclid and similar">
				Remove tracking{trackers ? ` (${trackers})` : ''}
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => (input = SAMPLE)} title="Load an example URL">Sample</button>
			<button type="button" class="ws-mb" onclick={() => (input = '')} disabled={!input}>Clear</button>
		</div>
	</div>

	<div class="ws-toolbar">
		<label class="url">
			<span class="ws-field">URL</span>
			<input id="url-in" bind:value={input} spellcheck="false" autocomplete="off" placeholder="https://example.com/path?query=value#fragment" aria-invalid={!!(parsed && !parsed.ok)} />
		</label>
	</div>

	{#if parsed && !parsed.ok}
		<p class="ws-alert" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			{parsed.error}
		</p>
	{/if}

	<div class="body">
		<section class="ws-pane" aria-labelledby="url-parts">
			<div class="ws-pane-head"><span class="ws-label" id="url-parts">Parts</span></div>
			<div class="scroll">
				{#if u}
					{#if u.assumedScheme}<p class="assume">No scheme was given, so <code>https://</code> is assumed.</p>{/if}
					<table class="parts">
						<tbody>
							{#each parts as [k, v] (k)}
								<tr>
									<th>{k}</th>
									<td><code>{v}</code></td>
									<td class="c">{#if k !== 'Password'}<CopyButton value={v.replace(/\s+\(.*\)$/, '')} label="Copy {k.toLowerCase()}" compact />{/if}</td>
								</tr>
							{/each}
							{#if u.segments.length}
								<tr>
									<th>Path segments</th>
									<td colspan="2">
										<ol class="segs">
											{#each u.segments as seg, i (i)}<li><code>{seg}</code></li>{/each}
										</ol>
									</td>
								</tr>
							{/if}
						</tbody>
					</table>
				{:else}
					<p class="empty">Paste a URL above to see its parts.</p>
				{/if}
			</div>
		</section>

		<section class="ws-pane" aria-labelledby="url-q">
			<div class="ws-pane-head">
				<span class="ws-label" id="url-q">Query parameters</span>
				{#if u}<span class="ws-file">{params.length}</span>{/if}
				<button type="button" class="link push" onclick={() => params.push(['', ''])} disabled={!u}>Add</button>
			</div>
			<div class="scroll">
				{#if u}
					{#if params.length}
						<div class="rows">
							{#each params as p, i (i)}
								<div class="prow" class:track={TRACKING_PARAMS.test(p[0])}>
									<input class="ws-input" bind:value={p[0]} aria-label="Name of parameter {i + 1}" placeholder="name" spellcheck="false" />
									<input class="ws-input" bind:value={p[1]} aria-label="Value of parameter {i + 1}" placeholder="value" spellcheck="false" />
									<button type="button" class="ws-mb x" onclick={() => params.splice(i, 1)} aria-label="Remove parameter {p[0] || i + 1}">✕</button>
								</div>
							{/each}
						</div>
					{:else}
						<p class="empty">No query string.</p>
					{/if}
					<label class="frag">
						<span>Fragment (after #)</span>
						<input id="url-hash" class="ws-input" bind:value={hash} spellcheck="false" placeholder="none" />
					</label>
				{:else}
					<p class="empty">Parameters can be edited here, and the URL is rebuilt below.</p>
				{/if}
			</div>
			{#if u}
				<div class="out" aria-labelledby="url-out">
					<span class="ws-label" id="url-out">{changed ? 'Edited URL' : 'Normalized URL'}</span>
					<code>{rebuilt}</code>
				</div>
			{/if}
		</section>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={!!u} class:bad={!!(parsed && !parsed.ok)}>
			<span class="ws-dot" aria-hidden="true"></span>
			{parsed && !parsed.ok ? 'Not a valid URL' : u ? (changed ? 'Edited' : 'Valid URL') : 'Waiting for a URL'}
		</span>
		{#if u}
			<span class="ws-counts">
				<span>{u.hostname}</span>
				<span>{params.length} {params.length === 1 ? 'parameter' : 'parameters'}</span>
				<span>{rebuilt.length} characters</span>
			</span>
			{#if trackers}<span class="ws-note">{trackers} tracking {trackers === 1 ? 'tag' : 'tags'}</span>{/if}
		{/if}
		<span class="ws-local">Runs in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
	<div class="notes">
	<p>
		Parsing uses the browser’s own URL parser, the same one that decides where a link really goes, so tricky inputs like
		<code>https://example.com@evil.test</code> show their real host here. Values are shown decoded; the edited URL is encoded
		again when it’s rebuilt. Hosts with accents or non-Latin letters are shown in their punycode form, which is what DNS
		actually looks up.
	</p>
	<p>
		“Remove tracking” drops common campaign tags such as <code>utm_*</code>, <code>fbclid</code>, <code>gclid</code> and
		<code>msclkid</code>, which identify where a click came from and don’t change the page. Parameters with the same name
		are kept as separate rows, in order.
	</p>
	</div>
</div>

<style>
	.ws-mb svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ws-toolbar {
		flex: none;
		border-bottom: 1px solid var(--line);
	}
	.url {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 20px;
	}
	.url input {
		flex: 1;
		min-width: 0;
		height: 36px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
		font-family: var(--font-mono);
		font-size: 14px;
		color: var(--text);
	}
	.url input:focus {
		outline: none;
		border-color: var(--line-strong);
	}
	.url input[aria-invalid='true'] {
		border-color: var(--danger);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.assume {
		margin: 0;
		padding: 12px 20px 0;
		font-size: 13px;
		color: var(--muted);
	}
	.parts {
		width: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
	}
	.parts th,
	.parts td {
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	.parts th {
		width: 1%;
		padding-left: 20px;
		white-space: nowrap;
		font-weight: 500;
		color: var(--muted);
	}
	.parts code {
		font-size: 13px;
		word-break: break-all;
	}
	.c {
		width: 1%;
		padding-right: 12px;
	}
	.segs {
		margin: 0;
		padding-left: 20px;
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 14px 20px 0;
	}
	.prow {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
		gap: 6px;
	}
	.prow .ws-input {
		width: 100%;
		min-width: 0;
	}
	.prow.track .ws-input {
		border-style: dashed;
		color: var(--muted);
	}
	.x {
		width: 30px;
		height: 30px;
		justify-content: center;
		padding: 0;
	}
	.empty {
		margin: 0;
		padding: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
	}
	.frag {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 16px 20px 20px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.frag .ws-input {
		width: 100%;
	}
	.out {
		display: flex;
		flex-direction: column;
		gap: 6px;
		flex: none;
		max-height: 30%;
		overflow: auto;
		padding: 12px 20px 14px;
		border-top: 1px solid var(--line);
		background: var(--card);
	}
	.out .ws-label {
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.out code {
		font-size: 13px;
		word-break: break-all;
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-auto-rows: minmax(240px, auto);
		}
	}
</style>
