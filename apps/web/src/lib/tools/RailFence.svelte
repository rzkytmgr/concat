<script lang="ts">
	import { railFence } from '@concat/core';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let rails = $state(3);

	const n = $derived(Math.max(2, Math.floor(Number(rails)) || 2));
	const convert = (m: Direction, input: string) => railFence(input, n, m === 'decode');

	const demo = 'WEAREDISCOVERED';
	const grid = $derived.by(() => {
		const cycle = 2 * (n - 1);
		const rows = Array.from({ length: n }, () => Array<string>(demo.length).fill(''));
		[...demo].forEach((c, i) => {
			const p = i % cycle;
			rows[p < n ? p : cycle - p][i] = c;
		});
		return rows;
	});
</script>

<TextConverter
	id="rail"
	bind:mode
	directions={{ encode: 'Encrypt', decode: 'Decrypt' }}
	labels={{ encode: ['Plaintext', 'Ciphertext'], decode: ['Ciphertext', 'Plaintext'] }}
	placeholders={{ encode: 'WE ARE DISCOVERED', decode: 'Paste the encrypted text' }}
	{convert}
>
	{#snippet options()}
		<label class="rails">
			<span>Rails</span>
			<input class="input" type="number" min="2" max="50" bind:value={rails} />
		</label>
	{/snippet}
	{#snippet footer()}
		<p>The message is written in a zigzag across {n} rows, then read off one row at a time:</p>
		<div class="zig" style:--cols={demo.length} aria-hidden="true">
			{#each grid as row, r (r)}
				{#each row as c, i (i)}<span class:on={c}>{c || '·'}</span>{/each}
			{/each}
		</div>
		<p>
			Every character takes part, spaces and punctuation included, so decrypt with exactly the text you were given.
			It's a transposition cipher: letters move but don't change, so letter frequencies give it away.
		</p>
	{/snippet}
</TextConverter>

<style>
	.rails {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--muted);
	}
	.rails .input {
		width: 64px;
		height: 30px;
		font-size: 13px;
	}
	.zig {
		display: grid;
		grid-template-columns: repeat(var(--cols), 1.6em);
		margin: 4px 0 16px;
		font-family: var(--font-mono);
		font-size: 14px;
		line-height: 1.8;
		text-align: center;
		color: var(--line-strong);
	}
	.zig .on {
		color: var(--text);
		font-weight: 600;
	}
</style>
