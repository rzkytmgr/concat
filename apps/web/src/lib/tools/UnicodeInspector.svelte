<script lang="ts">
	import { codePointInfo, inspectText } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';

	let input = $state('');
	const LIMIT = 1000;

	const info = $derived(input ? inspectText(input) : null);
	const chars = $derived([...input].slice(0, LIMIT).map((c, i) => ({ i, ...codePointInfo(c) })));
	const scripts = $derived(info ? Object.entries(info.scripts).sort((a, b) => b[1] - a[1]) : []);
	const mixed = $derived(scripts.length > 1);

	const cleaned = $derived(input ? [...input].filter((c) => !codePointInfo(c).suspicious).join('') : '');
	const forms = $derived(
		input
			? (['NFC', 'NFD', 'NFKC', 'NFKD'] as const).map((f) => ({ f, v: input.normalize(f), same: input.normalize(f) === input }))
			: []
	);

	const shown = (c: { char: string; invisible: boolean; cp: number }) =>
		c.cp === 0x20 ? '␠' : c.cp === 0x0a ? '↵' : c.cp === 0x09 ? '⇥' : c.invisible ? '' : /\p{M}/u.test(c.char) ? `◌${c.char}` : c.char;
	const entity = (cp: number) => `&#x${cp.toString(16).toUpperCase()};`;
	const jsEscape = (cp: number) => (cp > 0xffff ? `\\u{${cp.toString(16).toUpperCase()}}` : `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`);
</script>

<div class="card">
	<div class="card-head">
		<label class="card-title" for="uni-in">Text</label>
		<div class="card-actions">
			<button type="button" class="btn quiet" onclick={() => (input = 'Pay​Pal ⁠login: pаypal.com 👍🏽 café')}>Try an example</button>
			<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
		</div>
	</div>
	<textarea id="uni-in" class="editor" bind:value={input} spellcheck="false" placeholder="Paste text to look inside it"></textarea>
</div>

{#if info}
	<div class="stats">
		<div class="stat"><strong>{info.graphemes.toLocaleString()}</strong><span>characters you see</span></div>
		<div class="stat"><strong>{info.codePoints.toLocaleString()}</strong><span>code points</span></div>
		<div class="stat"><strong>{info.utf16Units.toLocaleString()}</strong><span>UTF-16 units (JS length)</span></div>
		<div class="stat"><strong>{info.utf8Bytes.toLocaleString()}</strong><span>UTF-8 bytes</span></div>
	</div>

	{#if info.suspicious.length || mixed}
		<section class="card warn" aria-labelledby="uni-warn">
			<div class="card-head">
				<h2 class="card-title" id="uni-warn">Worth a look</h2>
				{#if info.suspicious.length}
					<div class="card-actions"><CopyButton value={cleaned} label="Copy without hidden characters" /></div>
				{/if}
			</div>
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
		</section>
	{/if}

	<section class="card" aria-labelledby="uni-norm">
		<div class="card-head">
			<h2 class="card-title" id="uni-norm">Normalization</h2>
			<span class="hint">{info.nfc ? 'Already NFC, the usual form' : 'Not in NFC'}</span>
		</div>
		<div class="forms">
			{#each forms as x (x.f)}
				<div class="form">
					<span class="fname">{x.f}</span>
					<span class="flen">{[...x.v].length} code points{x.same ? ', same as input' : ''}</span>
					<CopyButton value={x.v} label="Copy {x.f}" compact />
				</div>
			{/each}
		</div>
	</section>

	<section class="card" aria-labelledby="uni-list">
		<div class="card-head">
			<h2 class="card-title" id="uni-list">Code points</h2>
			{#if info.codePoints > LIMIT}<span class="hint">First {LIMIT.toLocaleString()} of {info.codePoints.toLocaleString()}</span>{/if}
		</div>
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
	</section>
{/if}

<div class="notes">
	<p>
		One character on screen can be several code points: an emoji with a skin tone is two, a family emoji is five joined by
		zero-width joiners, and an accented letter may be a base letter plus a combining mark. JavaScript’s
		<code>.length</code> counts UTF-16 units, which is why emoji often count as two.
	</p>
	<p>
		Hidden characters such as zero-width spaces, direction overrides and the byte order mark are flagged because they break
		searches and comparisons, and can be used to disguise text. Normalization turns different spellings of the same text
		into one: NFC composes <code>e</code> + <code>◌́</code> into <code>é</code>, and the K forms also flatten look-alikes
		such as <code>ﬁ</code> into <code>fi</code>. Character names are shown for the invisible and special ones; for the
		rest, the category says what kind of character it is.
	</p>
</div>

<style>
	.editor {
		min-height: 140px;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
		gap: 12px;
		margin: 20px 0;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 18px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
	}
	.stat strong {
		font-size: 22px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.stat span {
		font-size: 13px;
		color: var(--muted);
	}
	.card + .card,
	.warn + .card {
		margin-top: 20px;
	}
	.warn {
		border-color: color-mix(in srgb, var(--syn-number) 45%, var(--line));
	}
	.warn ul {
		margin: 0;
		padding: 14px 24px 16px 42px;
		font-size: 14px;
	}
	.warn li + li {
		margin-top: 6px;
	}
	.forms {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	}
	.form {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 16px 12px 24px;
		border-top: 1px solid var(--line);
	}
	.fname {
		font-weight: 600;
		width: 48px;
	}
	.flen {
		flex: 1;
		font-size: 13px;
		color: var(--muted);
	}
	.scroll {
		overflow: auto;
		max-height: 640px;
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
		padding-left: 24px;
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
