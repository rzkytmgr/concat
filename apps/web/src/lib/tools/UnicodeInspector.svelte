<script lang="ts">
	import { codePointInfo, inspectText } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { escapeHtml } from '#lib/highlight.js';

	let input = $state('');
	const LIMIT = 1000;

	const info = $derived(input ? inspectText(input) : null);
	const chars = $derived([...input].slice(0, LIMIT).map((c, i) => ({ i, ...codePointInfo(c) })));
	const scripts = $derived(info ? Object.entries(info.scripts).sort((a, b) => b[1] - a[1]) : []);
	const mixed = $derived(scripts.length > 1);

	const cleaned = $derived(input ? [...input].filter((c) => !codePointInfo(c).suspicious).join('') : '');

	// The output pane shows the code point table, or the text cleaned or normalized.
	type View = 'points' | 'clean' | 'NFC' | 'NFD' | 'NFKC' | 'NFKD';
	let view = $state<View>('points');
	const table = $derived(
		chars.map((c) => [c.hex, c.name ?? c.category, c.script, c.utf8].join('\t')).join('\n')
	);
	const output = $derived.by(() => {
		if (!input) return '';
		if (view === 'points') return `Code point\tWhat it is\tScript\tUTF-8\n${table}`;
		if (view === 'clean') return cleaned;
		return input.normalize(view);
	});
	const same = $derived(view !== 'points' && !!input && output === input);

	const warnings = $derived((info?.suspicious.length ?? 0) + (mixed ? 1 : 0));

	// Hidden characters get a thin red marker in the editor. The marker has no width, so the
	// text layer stays aligned with what is typed.
	function render(value: string): string {
		let out = '';
		for (const c of value) {
			const cp = c.codePointAt(0) ?? 0;
			out += cp > 0x20 && codePointInfo(c).suspicious ? `<span class="uni-hid" title="U+${cp.toString(16).toUpperCase().padStart(4, '0')}"></span>${escapeHtml(c)}` : escapeHtml(c);
		}
		return out;
	}

	const SAMPLE = [
		'Pay\u200bPal \u2060login: p\u0430ypal.com',
		'Thumbs up: 👍🏽, family: 👨‍👩‍👧',
		'Two ways to write café: cafe\u0301 and caf\u00e9',
		'Ligature: ﬁle, full-width: ＡＢＣ'
	].join('\n');

	const shown = (c: { char: string; invisible: boolean; cp: number }) =>
		c.cp === 0x20 ? '␠' : c.cp === 0x0a ? '↵' : c.cp === 0x09 ? '⇥' : c.invisible ? '' : /\p{M}/u.test(c.char) ? `◌${c.char}` : c.char;
	const entity = (cp: number) => `&#x${cp.toString(16).toUpperCase()};`;
	const jsEscape = (cp: number) => (cp > 0xffff ? `\\u{${cp.toString(16).toUpperCase()}}` : `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`);
</script>

<Workspace
	id="uni"
	name="Unicode inspector"
	bind:input
	result={{ output, error: '' }}
	inputLabel="Text"
	outputLabel="Output"
	accept="text/*,.txt,.md,.csv,.json,.html"
	ext={view === 'points' ? 'tsv' : 'txt'}
	mime={view === 'points' ? 'text/tab-separated-values' : 'text/plain'}
	saveName={(base) => (view === 'points' ? `${base}.codepoints.tsv` : `${base}.${view === 'clean' ? 'clean' : view.toLowerCase()}.txt`)}
	sample={SAMPLE}
	inputRender={render}
	okLabel={info ? `${info.graphemes.toLocaleString()} characters · ${info.codePoints.toLocaleString()} code points` : 'Done'}
	extra={warnings ? `${warnings} ${warnings === 1 ? 'thing' : 'things'} worth a look` : ''}
	placeholder="Paste text to look inside it, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The text appears here"
	outputBody={view === 'points' ? pointsBody : undefined}
>
	{#snippet outputTools({ useOutput })}
		<Segmented
			label="Show"
			size="sm"
			bind:value={view}
			options={[
				{ value: 'points', label: 'Code points' },
				{ value: 'clean', label: 'Clean' },
				{ value: 'NFC', label: 'NFC' },
				{ value: 'NFD', label: 'NFD' },
				{ value: 'NFKC', label: 'NFKC' },
				{ value: 'NFKD', label: 'NFKD' }
			]}
		/>
		{#if view === 'points'}
			{#if info && info.codePoints > LIMIT}<span class="hint push">First {LIMIT.toLocaleString()} of {info.codePoints.toLocaleString()}</span>{/if}
		{:else}
			<span class="hint push">{same ? 'Same as the input' : view === 'clean' ? 'Hidden characters removed' : `In ${view}`}</span>
			<button type="button" class="link" onclick={useOutput} disabled={!output || same} title="Replace the input with this text">Use as input</button>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		One character on screen can be several code points: an emoji with a skin tone is two, a family emoji is five joined by
		zero-width joiners, and an accented letter may be a base letter plus a combining mark. JavaScript’s
		<code>.length</code> counts UTF-16 units, which is why emoji often count as two.
	</p>
	<p>
		Hidden characters such as zero-width spaces, direction overrides and the byte order mark are flagged (with a red marker in the text) because they break
		searches and comparisons, and can be used to disguise text. Normalization turns different spellings of the same text
		into one: NFC composes <code>e</code> + <code>◌́</code> into <code>é</code>, and the K forms also flatten look-alikes
		such as <code>ﬁ</code> into <code>fi</code>. Character names are shown for the invisible and special ones; for the
		rest, the category says what kind of character it is.
	</p>
	{/snippet}
</Workspace>

{#snippet pointsBody()}
	<div class="points" role="region" aria-label="Code points">
		{#if info}
			<div class="stats">
				<div class="stat"><strong>{info.graphemes.toLocaleString()}</strong><span>characters you see</span></div>
				<div class="stat"><strong>{info.codePoints.toLocaleString()}</strong><span>code points</span></div>
				<div class="stat"><strong>{info.utf16Units.toLocaleString()}</strong><span>UTF-16 units (JS length)</span></div>
				<div class="stat"><strong>{info.utf8Bytes.toLocaleString()}</strong><span>UTF-8 bytes</span></div>
			</div>
			{#if info.suspicious.length || mixed}
				<div class="warn">
					<strong>Worth a look</strong>
					<ul>
						{#each info.suspicious as s (s.cp)}
							<li><code>{s.hex}</code> {s.name ?? s.category} is hidden in the text{s.name?.includes('OVERRIDE') || s.name?.includes('ISOLATE') || s.name?.includes('EMBEDDING') ? ', and can make text display in a different order than it is stored' : ''}.</li>
						{/each}
						{#if mixed}
							<li>
								The text mixes scripts ({scripts.map(([s, n]) => `${s} ${n}`).join(', ')}). Letters from different scripts can look
								identical, like Latin <code>a</code> and Cyrillic <code>а</code>, a common trick in fake links.
							</li>
						{/if}
					</ul>
					{#if info.suspicious.length}<button type="button" class="link" onclick={() => (view = 'clean')}>Show the text without them</button>{/if}
				</div>
			{/if}
			<p class="nfc">{info.nfc ? 'Already in NFC, the usual form.' : 'Not in NFC: the same text could be stored with fewer or different code points.'}</p>
			<div class="scroll">
				<table>
					<thead>
						<tr><th></th><th>Code point</th><th>What it is</th><th>Script</th><th>UTF-8</th><th>HTML</th><th>JavaScript</th></tr>
					</thead>
					<tbody>
						{#each chars as c (c.i)}
							<tr class:sus={c.suspicious}>
								<td class="glyph" class:ghost={c.invisible || c.cp === 0x20}>{shown(c)}</td>
								<td><code>{c.hex}</code></td>
								<td>{c.name ?? c.category}{#if c.name}<span class="cat">{c.category}</span>{/if}</td>
								<td class="muted">{c.script}</td>
								<td><code class="bytes">{c.utf8}</code></td>
								<td><code>{entity(c.cp)}</code></td>
								<td><code>{jsEscape(c.cp)}</code></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="empty">Each character appears here with its code point, name, script and encodings.</p>
		{/if}
	</div>
{/snippet}

<style>
	.points {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		border-bottom: 1px solid var(--line);
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 12px 20px;
	}
	.stat + .stat {
		border-left: 1px solid var(--line);
	}
	.stat strong {
		font-size: 20px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.stat span {
		font-size: 12.5px;
		color: var(--muted);
	}
	.push {
		margin-left: auto;
	}
	.hint {
		color: var(--faint);
		white-space: nowrap;
	}
	.link {
		padding: 2px 4px;
		border: 0;
		background: none;
		font: inherit;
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
	.nfc,
	.empty {
		margin: 0;
		padding: 10px 20px;
		font-size: 13px;
		color: var(--faint);
	}
	.empty {
		padding-top: 16px;
	}
	:global(.uni-hid) {
		display: inline-block;
		width: 0;
		height: 1.25em;
		vertical-align: text-bottom;
		box-shadow: 0 0 0 1px #e5484d;
	}
	.warn {
		margin: 12px 20px 0;
		padding: 10px 14px;
		border: 1px solid color-mix(in srgb, var(--syn-number) 45%, var(--line));
		border-radius: var(--radius);
		background: color-mix(in srgb, var(--match) 30%, transparent);
		font-size: 13.5px;
	}
	.warn ul {
		margin: 6px 0 4px;
		padding-left: 18px;
	}
	.warn .link {
		margin-left: -4px;
	}
	.warn li + li {
		margin-top: 6px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
	}
	th,
	td {
		padding: 7px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		white-space: nowrap;
	}
	th {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--card);
		font-size: 12.5px;
		font-weight: 600;
		color: var(--muted);
	}
	th:first-child,
	td:first-child {
		padding-left: 20px;
	}
	.glyph {
		width: 48px;
		font-size: 20px;
		text-align: center;
	}
	.ghost {
		color: var(--faint);
		font-size: 14px;
	}
	.ghost:empty::before {
		content: '';
		display: inline-block;
		width: 14px;
		height: 18px;
		border: 1px dashed var(--faint);
		border-radius: 3px;
		vertical-align: middle;
	}
	tr.sus td {
		background: color-mix(in srgb, var(--match) 45%, transparent);
	}
	.cat {
		display: block;
		font-size: 12px;
		color: var(--faint);
	}
	.muted {
		color: var(--muted);
	}
	.bytes {
		color: var(--syn-number);
	}
</style>
