<script lang="ts">
	import { textStats } from '@concat/core';

	const TOP = 8;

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

	const topMax = $derived(s.topWords[0]?.[1] ?? 1);
	const blanks = $derived(Math.max(0, TOP - s.topWords.length));
</script>

<div class="layout">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="wc-in">Text</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea id="wc-in" class="editor" bind:value={input} placeholder="Paste an article, an essay, a commit message…"></textarea>
	</div>

	<aside class="side" aria-label="Statistics">
		<div class="card stats">
			{#each tiles as t (t.label)}
				<div class="tile" class:main={t.main}>
					<span class="value">{t.value}</span>
					<span class="label">{t.label}</span>
				</div>
			{/each}
		</div>

		<section class="card" aria-labelledby="wc-top">
			<div class="card-head">
				<h2 class="card-title" id="wc-top">Most used words</h2>
			</div>
			<ol>
				{#each s.topWords as [word, count] (word)}
					<li>
						<span class="word">{word}</span>
						<span class="bar" aria-hidden="true"><span style:width="{(count / topMax) * 100}%"></span></span>
						<span class="count">{count}</span>
					</li>
				{/each}
				{#each { length: blanks }, i (i)}
					<li class="blank" aria-hidden="true">
						<span class="word">{i === 0 && !s.topWords.length ? 'Appears once you add some text.' : '\u00a0'}</span>
						<span class="bar"></span>
						<span class="count"></span>
					</li>
				{/each}
			</ol>
		</section>
	</aside>
</div>

<div class="notes">
	<p>
		Words are found with the browser's word segmenter, so text in languages written without spaces, like Chinese or
		Thai, is counted by word rather than as one long run. Characters are counted the way you see them, so an emoji with a
		skin tone counts as one. Reading time assumes 230 words a minute, speaking time 130.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 20px;
		align-items: stretch;
	}
	.layout > .card {
		display: flex;
		flex-direction: column;
	}
	.editor {
		flex: 1;
		min-height: 260px;
		resize: none;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.tile {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 16px 20px;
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
		font-size: 20px;
		font-weight: 600;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
	}
	.main .value {
		font-size: 30px;
	}
	.label {
		font-size: 13px;
		color: var(--faint);
	}
	h2 {
		margin: 0;
	}
	ol {
		margin: 0;
		padding: 8px 20px 16px 24px;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 7rem) minmax(0, 1fr) 2.5rem;
		align-items: center;
		gap: 12px;
		padding: 6px 0;
		font-size: 14.5px;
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
	.blank .bar {
		visibility: hidden;
	}
	.blank .word {
		overflow: visible;
		color: var(--faint);
	}
	.blank:first-child .word {
		grid-column: 1 / -1;
	}
	.blank:first-child .bar,
	.blank:first-child .count {
		display: none;
	}

	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.editor {
			resize: vertical;
		}
	}
</style>
