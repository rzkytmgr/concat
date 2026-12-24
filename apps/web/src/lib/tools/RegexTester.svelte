<script lang="ts">
	import type { RegexMatch, RegexResult } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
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
	let view = $state<'matches' | 'replace'>('matches');
	const replaceOn = $derived(view === 'replace');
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

	const ok = $derived(!!pattern && !!result && !error && !slow);
	const count = $derived(`${matches.length.toLocaleString()}${result?.truncated ? '+' : ''} ${matches.length === 1 ? 'match' : 'matches'}`);
	const output = $derived(ok ? (replaceOn ? (replaced ?? '') : asList) : '');
	const problem = $derived(
		error ? error : slow ? 'Stopped after 1.5 seconds. Nested repeats like (a+)+ can take exponential time on text that almost matches.' : ''
	);

	let copiedLiteral = $state(false);
	async function copyLiteral() {
		try {
			await navigator.clipboard.writeText(`/${pattern}/${flagString}`);
			copiedLiteral = true;
			setTimeout(() => (copiedLiteral = false), 1400);
		} catch {
			copiedLiteral = false;
		}
	}

	const SAMPLE = `2026-12-01 09:14:02 INFO  api    GET /tools/json-format 200 12ms
2026-12-01 09:14:07 WARN  api    GET /tools/missing 404 3ms
2026-12-01 09:15:31 INFO  web    GET /category/text 200 8ms
2026-12-01 09:16:45 ERROR api    POST /share 500 241ms
2026-12-02 10:02:11 INFO  api    GET /tools/sql-format 200 15ms
2026-12-02 10:03:58 ERROR web    GET /tools/regex 502 1033ms
`;
	function onsample() {
		pattern = '^(?<date>\\d{4}-\\d{2}-\\d{2}) \\S+ (?<level>WARN|ERROR)\\s+\\w+\\s+(?<method>\\w+) (?<path>\\S+) (?<status>\\d{3})';
		flags = { g: true, i: false, m: true, s: false, u: false, y: false };
		replacement = '$<level> $<status> on $<date>: $<path>';
	}
</script>

<Workspace
	id="rx"
	name="Regex tester"
	bind:input={text}
	result={{ output, error: problem }}
	inputLabel="Test text"
	outputLabel="Output"
	accept="text/*,.txt,.log,.csv,.json,.md,.xml,.html"
	ext="txt"
	saveName={(base) => `${base}.${replaceOn ? 'replaced' : 'matches'}.txt`}
	sample={SAMPLE}
	{onsample}
	inputRender={render}
	okLabel={count}
	idleLabel={pattern && text ? 'No matches' : pattern ? 'Waiting for text' : 'Waiting for a pattern'}
	errorLabel={slow ? 'Pattern too slow' : 'Invalid pattern'}
	placeholder="Paste text to search here, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The text after replacing appears here"
	outputBody={replaceOn ? undefined : matchesBody}
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Flags</span>
		<div class="flags" role="group" aria-label="Flags">
			{#each FLAGS as x (x.f)}
				<button type="button" class="flag" aria-pressed={flags[x.f]} onclick={() => (flags[x.f] = !flags[x.f])} title="{x.label}: {x.help}">{x.f}</button>
			{/each}
		</div>
	{/snippet}

	{#snippet toolbar()}
		<div class="pat">
			<label class="pat-field">
				<span class="pat-label">Pattern</span>
				<span class="slash" aria-hidden="true">/</span>
				<input
					id="rx-pattern"
					bind:value={pattern}
					placeholder={'(?<year>\\d{4})-(?<month>\\d{2})'}
					spellcheck="false"
					autocomplete="off"
					autocapitalize="off"
					aria-invalid={!!error}
				/>
				<span class="slash" aria-hidden="true">/{flagString}</span>
			</label>
			<button type="button" class="link" onclick={copyLiteral} disabled={!pattern} title="Copy /pattern/flags">{copiedLiteral ? 'Copied' : 'Copy literal'}</button>
			{#if replaceOn}
				<label class="pat-field repl" title="$1 or $<name> for groups, $& for the whole match, $$ for a dollar sign">
					<span class="pat-label">Replace</span>
					<input id="rx-repl" bind:value={replacement} placeholder="$<month>/$<year>" spellcheck="false" autocomplete="off" />
				</label>
			{/if}
		</div>
	{/snippet}

	{#snippet outputTools()}
		<Segmented
			label="Show"
			size="sm"
			bind:value={view}
			options={[
				{ value: 'matches', label: 'Matches' },
				{ value: 'replace', label: 'Replace' }
			]}
		/>
		{#if replaceOn}
			<span class="hint push">$1, $&lt;name&gt;, $&amp;, $$</span>
		{/if}
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</Workspace>

{#snippet matchesBody()}
	<div class="matches">
		{#if !shown.length}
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
								<td class="mc"><code class="m" title={m.text}>{show(m.text)}</code></td>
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
{/snippet}

<style>
	.pat {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 8px 20px;
	}
	.pat-field {
		display: flex;
		align-items: center;
		gap: 6px;
		flex: 2;
		min-width: 0;
		height: 36px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--well);
		font-family: var(--font-mono);
		cursor: text;
	}
	.pat-field:focus-within {
		border-color: var(--line-strong);
		background: var(--card);
	}
	.pat-field.repl {
		flex: 1;
	}
	.pat-label {
		margin-right: 6px;
		font-family: var(--font-sans);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.pat-field input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: 0;
		background: none;
		font: inherit;
		font-size: 14.5px;
		color: var(--text);
		outline: none;
	}
	.pat-field:has(input[aria-invalid='true']) {
		border-color: color-mix(in srgb, #e5484d 55%, transparent);
	}
	.slash {
		font-size: 16px;
		color: var(--faint);
	}
	.link {
		flex: none;
		padding: 2px 4px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}
	.link:hover:not(:disabled) {
		color: var(--text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.link:disabled {
		color: var(--faint);
		cursor: default;
	}
	.flags {
		display: inline-flex;
		gap: 2px;
		padding: 2px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}
	.flag {
		width: 26px;
		height: 26px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		font-family: var(--font-mono);
		font-size: 13px;
		color: var(--faint);
		cursor: pointer;
	}
	.flag:hover {
		color: var(--text);
	}
	.flag[aria-pressed='true'] {
		background: var(--card);
		box-shadow: 0 0 0 1px var(--line);
		color: var(--text);
		font-weight: 600;
	}
	.hint {
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--faint);
		text-transform: none;
	}
	.push {
		margin-left: auto;
	}
	:global(mark.rx-m0) {
		background: var(--match);
		color: inherit;
		border-radius: 2px;
	}
	:global(mark.rx-m1) {
		background: var(--match-alt);
		color: inherit;
		border-radius: 2px;
	}
	:global(.rx-empty) {
		display: inline-block;
		width: 0;
		height: 1.2em;
		vertical-align: text-bottom;
		box-shadow: 0 0 0 1px var(--accent);
	}
	.matches {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.empty {
		margin: 0;
		padding: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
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
	/* Matches stay on one line; the table scrolls sideways when they are long. */
	td code {
		white-space: pre;
	}
	td {
		white-space: nowrap;
	}
	/* The whole match is cut short so the groups stay in view; hover shows all of it. */
	.m {
		display: block;
		max-width: 300px;
		overflow: hidden;
		text-overflow: ellipsis;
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
</style>
