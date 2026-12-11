<script lang="ts">
	import { caesar, rot47 } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let variant = $state<'letters' | 'rot47'>('letters');
	let shift = $state(13);
	let direction = $state<'encrypt' | 'decrypt'>('encrypt');
	let input = $state('');

	const s = $derived(((Math.floor(Number(shift)) || 0) % 26 + 26) % 26);
	const output = $derived(
		!input ? '' : variant === 'rot47' ? rot47(input) : caesar(input, direction === 'encrypt' ? s : -s)
	);

	const preview = $derived(input.slice(0, 120));
	const all = $derived(Array.from({ length: 25 }, (_, i) => ({ shift: i + 1, text: caesar(preview, -(i + 1)) })));
</script>

<div class="toolbar">
	<Segmented
		label="Variant"
		bind:value={variant}
		options={[
			{ value: 'letters', label: 'Caesar (A–Z)' },
			{ value: 'rot47', label: 'ROT47' }
		]}
	/>
	{#if variant === 'letters'}
		<Segmented
			label="Direction"
			size="sm"
			bind:value={direction}
			options={[
				{ value: 'encrypt', label: 'Encrypt' },
				{ value: 'decrypt', label: 'Decrypt' }
			]}
		/>
		<div class="shift">
			<label for="caesar-shift">Shift</label>
			<input id="caesar-range" type="range" min="1" max="25" bind:value={shift} aria-label="Shift" />
			<input id="caesar-shift" class="input" type="number" min="0" max="25" bind:value={shift} />
			<button type="button" class="btn quiet" class:on={s === 13} onclick={() => (shift = 13)}>ROT13</button>
		</div>
	{/if}
</div>

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="caesar-in">Text</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea id="caesar-in" class="editor" bind:value={input} spellcheck="false" placeholder="Type a message, or paste one to crack"></textarea>
	</div>
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="caesar-out">Result</label>
			{#if variant === 'letters'}<span class="hint">{direction === 'encrypt' ? `+${s}` : `−${s}`}{s === 13 ? ' (ROT13)' : ''}</span>{/if}
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = output)} disabled={!output}>Use as input</button>
				<CopyButton value={output} label="Copy result" />
			</div>
		</div>
		<textarea id="caesar-out" class="editor" value={output} readonly spellcheck="false" placeholder="The result appears here as you type"></textarea>
	</div>
</div>

{#if variant === 'letters' && /[a-z]/i.test(input)}
	<section class="card brute" aria-labelledby="caesar-all">
		<div class="card-head">
			<h2 class="card-title" id="caesar-all">Every shift, decrypted</h2>
			<span class="hint">Pick the line that reads as words{input.length > 120 ? ', first 120 characters shown' : ''}</span>
		</div>
		<ol>
			{#each all as row (row.shift)}
				<li>
					<button type="button" class="pick" class:on={direction === 'decrypt' && s === row.shift} onclick={() => ((shift = row.shift), (direction = 'decrypt'))}>
						<span class="n">−{row.shift}</span>
						<span class="t">{row.text}</span>
					</button>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<div class="notes">
	<p>
		{variant === 'letters'
			? 'Only the letters A–Z are shifted; case is kept and digits, punctuation and accented letters pass through. ROT13 is a shift of 13, which undoes itself.'
			: 'ROT47 rotates every printable ASCII character from ! to ~, so digits and punctuation change too. Running it twice gives the original back.'}
		There are only 25 possible keys, so this hides nothing from anyone who tries.
	</p>
</div>

<style>
	.shift {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 14px;
		color: var(--muted);
	}
	.shift input[type='range'] {
		width: 160px;
	}
	.shift .input {
		width: 72px;
		height: 36px;
	}
	.btn.on {
		background: var(--hover);
		color: var(--text);
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
	}
	.editor {
		min-height: 240px;
	}
	.brute {
		margin-top: 24px;
	}
	h2 {
		margin: 0;
	}
	ol {
		margin: 0;
		padding: 8px;
		list-style: none;
		columns: 2;
		column-gap: 8px;
	}
	.pick {
		display: flex;
		gap: 14px;
		width: 100%;
		padding: 7px 12px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		text-align: left;
		cursor: pointer;
	}
	.pick:hover {
		background: var(--hover);
	}
	.pick.on {
		background: var(--accent-soft);
	}
	.n {
		flex: none;
		width: 30px;
		font-size: 13px;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.t {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-mono);
		font-size: 13.5px;
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
		ol {
			columns: 1;
		}
	}
	@media (max-width: 640px) {
		.shift input[type='range'] {
			display: none;
		}
	}
</style>
