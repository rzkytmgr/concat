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
</script>

<section class="card">
	<div class="card-head">
		<label class="card-title" for="url-in">URL</label>
		<div class="card-actions">
			<button type="button" class="btn quiet" onclick={() => (input = 'https://shop.example.com:8443/products/caf%C3%A9-mug?color=blue&size=M&utm_source=newsletter&utm_campaign=spring&fbclid=abc123#reviews')}>Try an example</button>
			<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
		</div>
	</div>
	<textarea id="url-in" class="editor is-data" bind:value={input} spellcheck="false" placeholder="https://example.com/path?query=value#fragment"></textarea>
</section>

{#if parsed && !parsed.ok}
	<p class="notice is-error top" role="alert">
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
		{parsed.error}
	</p>
{/if}

{#if u}
	{#if u.assumedScheme}
		<p class="assume">No scheme was given, so <code>https://</code> is assumed.</p>
	{/if}
	<div class="grid">
		<section class="card" aria-labelledby="url-parts">
			<div class="card-head"><h2 class="card-title" id="url-parts">Parts</h2></div>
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
									{#each u.segments as s, i (i)}<li><code>{s}</code></li>{/each}
								</ol>
							</td>
						</tr>
					{/if}
				</tbody>
			</table>
		</section>

		<section class="card" aria-labelledby="url-q">
			<div class="card-head">
				<h2 class="card-title" id="url-q">Query parameters</h2>
				<span class="hint">{params.length}</span>
				<div class="card-actions">
					{#if trackers}<button type="button" class="btn quiet" onclick={stripTracking}>Remove {trackers} tracking</button>{/if}
					<button type="button" class="btn quiet" onclick={() => params.push(['', ''])}>Add</button>
				</div>
			</div>
			{#if params.length}
				<div class="rows">
					{#each params as p, i (i)}
						<div class="prow" class:track={TRACKING_PARAMS.test(p[0])}>
							<input class="input is-data" bind:value={p[0]} aria-label="Name of parameter {i + 1}" placeholder="name" spellcheck="false" />
							<input class="input is-data" bind:value={p[1]} aria-label="Value of parameter {i + 1}" placeholder="value" spellcheck="false" />
							<button type="button" class="btn quiet x" onclick={() => params.splice(i, 1)} aria-label="Remove parameter {p[0] || i + 1}">✕</button>
						</div>
					{/each}
				</div>
			{:else}
				<p class="empty">No query string.</p>
			{/if}
			<div class="frag">
				<label class="field-label" for="url-hash">Fragment (after #)</label>
				<input id="url-hash" class="input is-data" bind:value={hash} spellcheck="false" placeholder="none" />
			</div>
		</section>
	</div>

	<section class="card result" aria-labelledby="url-out">
		<div class="card-head">
			<h2 class="card-title" id="url-out">{changed ? 'Edited URL' : 'Normalized URL'}</h2>
			<div class="card-actions">
				{#if changed}<button type="button" class="btn quiet" onclick={apply}>Use as input</button>{/if}
				<CopyButton value={rebuilt} label="Copy URL" />
			</div>
		</div>
		<p class="href"><code>{rebuilt}</code></p>
	</section>
{/if}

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

<style>
	.editor {
		min-height: 96px;
	}
	.top {
		margin-top: 16px;
	}
	.assume {
		margin: 14px 0 0;
		font-size: 13.5px;
		color: var(--muted);
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.parts {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	.parts th,
	.parts td {
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	.parts tr:last-child th,
	.parts tr:last-child td {
		border-bottom: 0;
	}
	.parts th {
		width: 1%;
		padding-left: 24px;
		white-space: nowrap;
		font-weight: 500;
		color: var(--muted);
	}
	.parts code {
		word-break: break-all;
	}
	.c {
		width: 1%;
		padding-right: 16px;
	}
	.segs {
		margin: 0;
		padding-left: 20px;
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 16px 24px 0;
	}
	.prow {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
		gap: 8px;
	}
	.prow.track .input {
		border-style: dashed;
		color: var(--muted);
	}
	.x {
		width: 36px;
		padding: 0;
	}
	.empty {
		margin: 0;
		padding: 16px 24px 0;
		color: var(--muted);
	}
	.frag {
		padding: 16px 24px 20px;
	}
	.result {
		margin-top: 20px;
	}
	.href {
		margin: 0;
		padding: 16px 24px 20px;
		word-break: break-all;
		font-size: 14px;
	}
	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
