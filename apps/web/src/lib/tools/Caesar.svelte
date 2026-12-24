<script lang="ts">
	import { caesar, rot47 } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import Workspace from '#lib/components/Workspace.svelte';

	let variant = $state<'letters' | 'rot47'>('letters');
	let shift = $state(13);
	let direction = $state<'encrypt' | 'decrypt'>('encrypt');
	let input = $state('');

	const s = $derived(((Math.floor(Number(shift)) || 0) % 26 + 26) % 26);
	const output = $derived(
		!input ? '' : variant === 'rot47' ? rot47(input) : caesar(input, direction === 'encrypt' ? s : -s)
	);
	const result = $derived({ output, error: '' });
	let view = $state<'result' | 'all'>('result');
	const canCrack = $derived(variant === 'letters' && /[a-z]/i.test(input));
	const SAMPLE = 'Wkh txlfn eurzq ira mxpsv ryhu wkh odcb grj.';

	const preview = $derived(input.slice(0, 120));
	const all = $derived(Array.from({ length: 25 }, (_, i) => ({ shift: i + 1, text: caesar(preview, -(i + 1)) })));
</script>

{#snippet allShifts()}
	<div class="brute">
		<p class="brute-hint">Pick the line that reads as words{input.length > 120 ? '. First 120 characters shown' : ''}.</p>
		<ol>
			{#each all as row (row.shift)}
				<li>
					<button type="button" class="pick" class:on={direction === 'decrypt' && s === row.shift} onclick={() => ((shift = row.shift), (direction = 'decrypt'), (view = 'result'))}>
						<span class="n">−{row.shift}</span>
						<span class="t">{row.text}</span>
					</button>
				</li>
			{/each}
		</ol>
	</div>
{/snippet}

<Workspace
	id="caesar"
	name="Caesar cipher"
	bind:input
	{result}
	inputLabel="Text"
	outputLabel={view === 'all' && canCrack ? 'Every shift, decrypted' : 'Result'}
	placeholder="Type a message, or paste one to crack. Drop a file or press Ctrl+O"
	accept="text/*,.txt"
	saveName={(base) => `${base}.${variant === 'rot47' ? 'rot47' : direction === 'encrypt' ? 'encrypted' : 'decrypted'}.txt`}
	wrapLines
	sample={SAMPLE}
	onsample={() => ((variant = 'letters'), (direction = 'decrypt'), (shift = 3))}
	okLabel={variant === 'rot47' ? 'ROT47' : `${direction === 'encrypt' ? 'Encrypted' : 'Decrypted'} · shift ${direction === 'encrypt' ? '+' : '−'}${s}${s === 13 ? ' (ROT13)' : ''}`}
	outputBody={view === 'all' && canCrack ? allShifts : undefined}
>
	{#snippet toolbar()}
		<div class="ws-row">
			<Segmented
				label="Variant"
				size="sm"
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
				<span class="shift">
					<label class="ws-field" for="caesar-shift">Shift</label>
					<input id="caesar-range" type="range" min="1" max="25" bind:value={shift} aria-label="Shift" />
					<input id="caesar-shift" class="ws-input" type="number" min="0" max="25" bind:value={shift} />
					<button type="button" class="ws-mb" class:on={s === 13} onclick={() => (shift = 13)} aria-pressed={s === 13}>ROT13</button>
				</span>
			{/if}
		</div>
	{/snippet}

	{#snippet outputTools({ result: r })}
		<span class="push"></span>
		{#if canCrack}
			<Segmented
				label="Output view"
				size="sm"
				bind:value={view}
				options={[
					{ value: 'result', label: 'Result' },
					{ value: 'all', label: 'Every shift' }
				]}
			/>
		{/if}
		<button type="button" class="link" onclick={() => (input = r.output)} disabled={!r.output || view === 'all'} title="Replace the input with this result">Use as input</button>
	{/snippet}

	{#snippet notes()}
		<p>
			{variant === 'letters'
				? 'Only the letters A–Z are shifted; case is kept and digits, punctuation and accented letters pass through. ROT13 is a shift of 13, which undoes itself.'
				: 'ROT47 rotates every printable ASCII character from ! to ~, so digits and punctuation change too. Running it twice gives the original back.'}
			There are only 25 possible keys, so this hides nothing from anyone who tries. “Every shift” above the result lists all of them.
		</p>
	{/snippet}
</Workspace>

<style>
	.shift {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.shift input[type='range'] {
		width: 140px;
		accent-color: var(--accent);
	}
	.shift .ws-input {
		width: 60px;
	}
	.ws-mb.on {
		background: var(--hover);
		color: var(--text);
	}
	.push {
		margin-left: auto;
	}
	.brute {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 12px 8px;
	}
	.brute-hint {
		margin: 0 8px 8px;
		font-size: 12.5px;
		color: var(--faint);
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.pick {
		display: flex;
		gap: 14px;
		width: 100%;
		padding: 6px 10px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font: inherit;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.pick:hover {
		background: var(--hover-soft);
	}
	.pick.on {
		background: var(--hover);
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
		font-size: 13px;
	}
	@media (max-width: 640px) {
		.shift input[type='range'] {
			display: none;
		}
	}
</style>
