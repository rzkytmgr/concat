<script lang="ts">
	import type { RegexMatch, RegexResult } from '@concat/core';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import CodeView from '#lib/components/CodeView.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import { escapeHtml } from '#lib/highlight.js';
	import { runInWorker } from '#lib/regex.js';

	const FLAGS = [
		{ f: 'g', label: 'Global', help: 'Find every match, not just the first' },
		{ f: 'i', label: 'Ignore case', help: 'A matches a' },
		{ f: 'm', label: 'Multiline', help: '^ and $ match at each line' },
		{ f: 's', label: 'Dot all', help: '. also matches line breaks' },
		{ f: 'u', label: 'Unicode', help: 'Treat the pattern as Unicode code points' },
		{ f: 'y', label: 'Sticky', help: 'Match only where the last match ended' }
	] as const;

	let pattern = $state('');
	let flags = $state<Record<string, boolean>>({ g: true, i: false, m: true, s: false, u: false, y: false });
	let text = $state('');
	let replaceOn = $state(false);
	let replacement = $state('');

	let result = $state<RegexResult | null>(null);
	let replaced = $state<string | null>(null);
	let error = $state('');
	let slow = $state(false);
	let latest = 0;

	const flagString = $derived(
		FLAGS.map((x) => x.f)
			.filter((f) => flags[f])
			.join('')
	);

	$effect(() => {
		const p = pattern;
		const f = flagString;
		const t = text;
		const r = replaceOn ? replacement : null;
		const ticket = ++latest;
		if (!p) {
			result = null;
			replaced = null;
			error = '';
			slow = false;
			return;
		}
		const timer = setTimeout(async () => {
			const out = await runInWorker(p, f, t, r);
			if (ticket !== latest) return;
			slow = !!out.timedOut;
			error = out.error;
			result = out.result;
			replaced = out.replaced;
		}, 120);
		return () => clearTimeout(timer);
	});

	const matches = $derived(result?.matches ?? []);

	function render(value: string): string {
		if (!matches.length || error || slow) return escapeHtml(value);
		let out = '';
		let at = 0;
		matches.forEach((m, i) => {
			if (m.index < at || m.end > value.length) return;
			out += escapeHtml(value.slice(at, m.index));
			out += m.end === m.index ? '<span class="rx-empty"></span>' : `<mark class="rx-m${i % 2}">${escapeHtml(value.slice(m.index, m.end))}</mark>`;
			at = m.end;
		});
		return out + escapeHtml(value.slice(at));
	}

	const groupCount = $derived(matches.reduce((n, m) => Math.max(n, m.groups.length), 0));
	const shown = $derived(matches.slice(0, 200));
	const asList = $derived(matches.map((m) => m.text).join('\n'));
	const lineOf = (m: RegexMatch) => text.slice(0, m.index).split('\n').length;
	const show = (s: string | undefined) => (s === undefined ? '' : s === '' ? '""' : s);
</script>

<section class="card pat">
	<div class="card-head">
		<label class="card-title" for="rx-pattern">Pattern</label>
		{#if pattern}<div class="card-actions"><CopyButton value={`/${pattern}/${flagString}`} label="Copy as literal" /></div>{/if}
	</div>
	<div class="row">
		<span class="slash">/</span>
		<input
			id="rx-pattern"
			class="input is-data"
			bind:value={pattern}
			placeholder={'(?<year>\\d{4})-(?<month>\\d{2})'}
			spellcheck="false"
			autocomplete="off"
			autocapitalize="off"
			aria-invalid={!!error}
		/>
		<span class="slash">/{flagString}</span>
	</div>
	<div class="flags" role="group" aria-label="Flags">
		{#each FLAGS as x (x.f)}
			<label class="flag" title={x.help}>
				<input type="checkbox" bind:checked={flags[x.f]} />
				<code>{x.f}</code>
				{x.label}
			</label>
		{/each}
	</div>
	{#if error}
		<p class="notice is-error" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			{error}
		</p>
	{:else if slow}
		<p class="notice is-error" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			Stopped after 1.5 seconds. Nested repeats like <code>(a+)+</code> can take exponential time on text that almost matches.
		</p>
	{/if}
</section>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="rx-text">Test text</label>
			<span class="hint" aria-live="polite">
				{#if pattern && result && !error && !slow}
					{matches.length.toLocaleString()}{result.truncated ? '+' : ''} {matches.length === 1 ? 'match' : 'matches'}
				{/if}
			</span>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (text = '')} disabled={!text}>Clear</button>
			</div>
		</div>
		<CodeEditor id="rx-text" bind:value={text} {render} placeholder={'Paste text to search\n\nReleased 2024-05-17, patched 2024-06-02.'} />
	</div>

	<div class="card">
		<div class="card-head">
			<h2 class="card-title">{replaceOn ? 'Replace' : 'Matches'}</h2>
			<label class="switch"><input type="checkbox" bind:checked={replaceOn} /> Replace</label>
			<div class="card-actions">
				{#if replaceOn}
					<CopyButton value={replaced ?? ''} label="Copy result" />
				{:else}
					<CopyButton value={asList} label="Copy matches" />
				{/if}
			</div>
		</div>
		{#if replaceOn}
			<div class="repl">
				<label class="field-label" for="rx-repl">Replace with</label>
				<input id="rx-repl" class="input is-data" bind:value={replacement} placeholder="$<month>/$<year>" spellcheck="false" autocomplete="off" />
				<p class="field-help"><code>$1</code>, <code>$&lt;name&gt;</code> for groups, <code>$&amp;</code> for the whole match, <code>$$</code> for a dollar sign.</p>
			</div>
			<CodeView value={replaced ?? ''} lang="plain" label="Text after replacing" placeholder="The replaced text appears here" />
		{:else if !shown.length}
			<p class="empty">{pattern ? (error || slow ? 'Fix the pattern to see matches.' : 'No matches.') : 'Type a pattern to see what it matches.'}</p>
		{:else}
			<div class="scroll">
				<table>
					<thead>
						<tr>
							<th>#</th>
							<th>Match</th>
							{#each Array.from({ length: groupCount }, (_, i) => i) as g (g)}
								<th>{result?.groupNames[g] ?? `$${g + 1}`}</th>
							{/each}
							<th class="pos">Line · index</th>
						</tr>
					</thead>
					<tbody>
						{#each shown as m, i (i)}
							<tr>
								<td class="n">{i + 1}</td>
								<td><code class="m">{show(m.text)}</code></td>
								{#each Array.from({ length: groupCount }, (_, g) => g) as g (g)}
									<td>{#if m.groups[g] === undefined}<span class="undef">—</span>{:else}<code>{show(m.groups[g])}</code>{/if}</td>
								{/each}
								<td class="pos">{lineOf(m)} · {m.index}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				{#if matches.length > shown.length || result?.truncated}
					<p class="more">Showing the first {shown.length} of {matches.length.toLocaleString()}{result?.truncated ? '+' : ''} matches.</p>
				{/if}
			</div>
		{/if}
	</div>
</div>

<div class="notes">
	<p>
		This uses your browser’s own JavaScript engine, so what matches here matches in Node and in front-end code. Other
		languages are close but not identical: Python, PCRE and Go differ on lookbehind, possessive quantifiers and named group
		syntax. Patterns run in a background worker and are stopped after 1.5 seconds, so a runaway pattern can’t freeze the
		page.
	</p>
	<details>
		<summary>Quick reference</summary>
		<table class="ref">
			<tbody>
				<tr><td><code>.</code></td><td>any character except a line break</td><td><code>\d \w \s</code></td><td>digit, word character, whitespace</td></tr>
				<tr><td><code>[abc] [^abc]</code></td><td>one of, none of</td><td><code>\b</code></td><td>word boundary</td></tr>
				<tr><td><code>* + ?</code></td><td>0 or more, 1 or more, optional</td><td><code>&#123;2,5&#125;</code></td><td>between 2 and 5 times</td></tr>
				<tr><td><code>*? +?</code></td><td>as few as possible</td><td><code>^ $</code></td><td>start, end</td></tr>
				<tr><td><code>(…)</code></td><td>capture group</td><td><code>(?&lt;name&gt;…)</code></td><td>named group</td></tr>
				<tr><td><code>(?:…)</code></td><td>group without capturing</td><td><code>a|b</code></td><td>either</td></tr>
				<tr><td><code>(?=…) (?!…)</code></td><td>followed by, not followed by</td><td><code>(?&lt;=…) (?&lt;!…)</code></td><td>preceded by, not preceded by</td></tr>
				<tr><td><code>\1 \k&lt;name&gt;</code></td><td>same text as a group</td><td><code>\p&#123;L&#125;</code></td><td>any letter (needs <code>u</code>)</td></tr>
			</tbody>
		</table>
	</details>
</div>

<style>
	.pat {
		margin-bottom: 20px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 16px 24px 0;
	}
	.row .input {
		flex: 1;
		height: 44px;
		font-size: 15px;
	}
	.slash {
		font-family: var(--font-mono);
		font-size: 18px;
		color: var(--faint);
	}
	.flags {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 20px;
		padding: 14px 24px 18px;
	}
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13.5px;
		color: var(--muted);
		cursor: pointer;
	}
	.flag code {
		font-weight: 600;
		color: var(--text);
	}
	.pat .notice {
		margin: 0 24px 18px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > .card {
		display: flex;
		flex-direction: column;
		min-height: 380px;
	}
	.io :global(.code-edit textarea),
	.io :global(pre.code) {
		min-height: 320px;
	}
	.io :global(mark.rx-m0) {
		background: var(--match);
		color: inherit;
		border-radius: 2px;
	}
	.io :global(mark.rx-m1) {
		background: var(--match-alt);
		color: inherit;
		border-radius: 2px;
	}
	.io :global(.rx-empty) {
		display: inline-block;
		width: 0;
		height: 1.2em;
		vertical-align: text-bottom;
		box-shadow: 0 0 0 1px var(--accent);
	}
	.repl {
		padding: 16px 24px;
		border-bottom: 1px solid var(--line);
	}
	.repl .field-help {
		margin: 8px 0 0;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.scroll {
		overflow: auto;
		max-height: 520px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
	}
	th,
	td {
		padding: 8px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	th {
		position: sticky;
		top: 0;
		background: var(--card);
		font-weight: 600;
		font-size: 12.5px;
		color: var(--muted);
	}
	th:first-child,
	td:first-child {
		padding-left: 24px;
	}
	td code {
		white-space: pre-wrap;
		word-break: break-all;
	}
	.n,
	.pos {
		color: var(--faint);
		white-space: nowrap;
	}
	.pos {
		text-align: right;
		padding-right: 24px;
	}
	.undef {
		color: var(--faint);
	}
	.more {
		margin: 0;
		padding: 12px 24px;
		font-size: 13px;
		color: var(--faint);
	}
	details {
		margin-top: 12px;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
	}
	.ref {
		margin-top: 12px;
	}
	.ref td {
		padding: 6px 12px 6px 0;
	}
	.ref td:first-child {
		padding-left: 0;
	}
	.ref td:nth-child(odd) {
		white-space: nowrap;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
