<script lang="ts">
	import { textStats } from '@concat/core';

	// The side panel is as tall as the window now, so it lists more words than before.
	const TOP = 15;
	const MAX_FILE = 5 * 1024 * 1024;

	let input = $state('');
	const s = $derived(textStats(input, TOP));

	const n = (v: number) => v.toLocaleString();
	const duration = (minutes: number) => {
		if (minutes === 0) return '0 sec';
		const secs = Math.max(1, Math.round(minutes * 60));
		return secs < 60 ? `${secs} sec` : `${Math.floor(secs / 60)} min ${secs % 60 ? `${secs % 60} sec` : ''}`.trim();
	};

	const tiles = $derived([
		{ label: 'Words', value: n(s.words), main: true },
		{ label: 'Characters', value: n(s.characters), main: true },
		{ label: 'Without spaces', value: n(s.charactersNoSpaces) },
		{ label: 'Sentences', value: n(s.sentences) },
		{ label: 'Paragraphs', value: n(s.paragraphs) },
		{ label: 'Lines', value: n(s.lines) },
		{ label: 'Bytes (UTF-8)', value: n(s.bytes) },
		{ label: 'Reading time', value: duration(s.readingMinutes) },
		{ label: 'Speaking time', value: duration(s.speakingMinutes) }
	]);

	let fileName = $state<string>();
	let notice = $state('');
	let dragging = $state(false);
	let copied = $state(false);
	let picker: HTMLInputElement;
	let area = $state<HTMLTextAreaElement>();

	async function load(file: File | undefined) {
		if (!file) return;
		notice = '';
		if (file.size > MAX_FILE) {
			notice = `“${file.name}” is larger than 5 MB.`;
			return;
		}
		const text = await file.text();
		if (text.includes('\u0000')) {
			notice = `“${file.name}” doesn’t look like a text file.`;
			return;
		}
		input = text;
		fileName = file.name;
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(input);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function clear() {
		input = '';
		fileName = undefined;
		notice = '';
		area?.focus();
	}

	const SAMPLE = `Most of the tools on this site started as one-off scripts. A JSON file that would not parse, a SQL query someone pasted into a chat without line breaks, a diff between two config files that only differed in indentation. Each time the quickest fix was a small page that did one thing in the browser.

After a while there were dozens of them, and the hard part stopped being the tools themselves. It became finding the right one, and giving each of them enough room. A formatter squeezed into a narrow card is fine for a short snippet, but a log file or a long article needs the whole screen.

So the text tools now open in a full-width editor. The input sits on the left, the result on the right, and the status bar keeps the counts in view. Nothing is uploaded: everything runs in this tab, and closing it is enough to forget what you pasted.`;

	function onkeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'o') {
			e.preventDefault();
			picker.click();
		}
	}

	const topMax = $derived(s.topWords[0]?.[1] ?? 1);
	const blanks = $derived(Math.max(0, TOP - s.topWords.length));
</script>

<svelte:window {onkeydown} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="Word counter">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => picker.click()} title="Open a text file (Ctrl+O)">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
				Open
			</button>
			<button type="button" class="ws-mb" onclick={copy} disabled={!input} title="Copy the text">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => ((input = SAMPLE), (fileName = undefined))} title="Load a short example">Sample</button>
			<button type="button" class="ws-mb" onclick={clear} disabled={!input}>Clear</button>
			<input bind:this={picker} type="file" accept="text/*,.txt,.md,.csv,.html,.json,.log" hidden onchange={(e) => (load(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
		</div>
		{#if fileName}<span class="file" title={fileName}>{fileName}</span>{/if}
	</div>

	{#if notice}
		<div class="ws-alert" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			<p>{notice}</p>
			<button type="button" class="ws-link" onclick={() => (notice = '')}>Dismiss</button>
		</div>
	{/if}

	<div class="body">
		<section
			class="pane"
			aria-label="Text"
			ondragover={(e) => (e.preventDefault(), (dragging = true))}
			ondragleave={() => (dragging = false)}
			ondrop={(e) => {
				e.preventDefault();
				dragging = false;
				load(e.dataTransfer?.files[0]);
			}}
		>
			<textarea
				id="wc-in"
				bind:this={area}
				bind:value={input}
				class="text"
				spellcheck="true"
				aria-label="Text to count"
				placeholder="Paste an article, an essay or a commit message, drop a text file, or press Ctrl+O to open one."
			></textarea>
			{#if dragging}<div class="drop" aria-hidden="true">Drop a text file to count it</div>{/if}
		</section>

		<aside class="side" aria-label="Statistics">
			<div class="stats">
				{#each tiles as t (t.label)}
					<div class="tile" class:main={t.main}>
						<span class="value">{t.value}</span>
						<span class="label">{t.label}</span>
					</div>
				{/each}
			</div>

			<section class="top" aria-labelledby="wc-top">
				<h2 id="wc-top">Most used words</h2>
				{#if s.topWords.length}
					<ol>
						{#each s.topWords as [word, count] (word)}
							<li>
								<span class="word">{word}</span>
								<span class="bar" aria-hidden="true"><span style:width="{(count / topMax) * 100}%"></span></span>
								<span class="count">{count}</span>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="empty">Appears once you add some text.</p>
				{/if}
			</section>
		</aside>
	</div>

	<footer class="ws-status">
		<span class="ws-counts">
			<span>{n(s.words)} {s.words === 1 ? 'word' : 'words'}</span>
			<span>{n(s.characters)} chars</span>
			<span>{n(s.lines)} {s.lines === 1 ? 'line' : 'lines'}</span>
		</span>
		<span>Reading {duration(s.readingMinutes)} · speaking {duration(s.speakingMinutes)}</span>
		<span class="ws-local">Runs in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
	<div class="notes">
		<p>
			Words are found with the browser's word segmenter, so text in languages written without spaces, like Chinese or
			Thai, is counted by word rather than as one long run. Characters are counted the way you see them, so an emoji with a
			skin tone counts as one. Reading time assumes 230 words a minute, speaking time 130.
		</p>
	</div>
</div>

<style>
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.file {
		overflow: hidden;
		font-family: var(--font-mono);
		font-size: 12.5px;
		color: var(--muted);
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	/* The text on the left, the numbers in a fixed column on the right. */
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		flex: 1;
		min-height: 0;
	}
	.pane {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 0;
	}
	.text {
		flex: 1;
		min-height: 0;
		width: 100%;
		padding: 28px max(24px, calc((100% - 760px) / 2)) 48px;
		border: 0;
		background: var(--card);
		color: var(--text);
		font-family: var(--font-sans);
		font-size: 15.5px;
		line-height: 1.7;
		resize: none;
		outline: none;
	}
	.drop {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border: 2px dashed var(--line-strong);
		background: color-mix(in srgb, var(--card) 85%, transparent);
		font-size: 14px;
		font-weight: 500;
		pointer-events: none;
	}
	.side {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-left: 1px solid var(--line);
		background: var(--well);
		overflow-y: auto;
	}
	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border-bottom: 1px solid var(--line);
	}
	.tile {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 20px;
		border-top: 1px solid var(--line);
	}
	.tile:nth-child(-n + 2) {
		border-top: 0;
	}
	.tile:nth-child(odd) {
		border-right: 1px solid var(--line);
	}
	.tile:last-child:nth-child(odd) {
		grid-column: 1 / -1;
		border-right: 0;
	}
	.value {
		font-size: 19px;
		font-weight: 600;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
	}
	.main .value {
		font-size: 28px;
	}
	.label {
		font-size: 12.5px;
		color: var(--faint);
	}
	.top {
		padding: 14px 20px 20px;
	}
	h2 {
		margin: 0 0 6px;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 7rem) minmax(0, 1fr) 2.5rem;
		align-items: center;
		gap: 12px;
		padding: 5px 0;
		font-size: 14px;
	}
	.word {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bar {
		height: 6px;
		border-radius: 3px;
		background: var(--hover);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--i-text);
	}
	.count {
		text-align: right;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.empty {
		margin: 6px 0 0;
		font-size: 13.5px;
		color: var(--faint);
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) auto;
		}
		.side {
			max-height: 45%;
			border-left: 0;
			border-top: 1px solid var(--line);
		}
	}
</style>
