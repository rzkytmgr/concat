<script lang="ts" module>
	export type Direction = 'encode' | 'decode';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Segmented from './Segmented.svelte';
	import Workspace from './Workspace.svelte';

	// Two-way converters (Base64, hex, Morse, ciphers…) in the full-window workspace: the
	// direction switch and the tool's own options sit in the menu bar, input and output side by
	// side, and Swap turns the result around to convert it back.
	let {
		id,
		name,
		mode = $bindable('encode'),
		directions,
		labels,
		placeholders,
		convert,
		sample: sampleText = 'Hello, World! 123',
		options: toolOptions,
		footer
	}: {
		id: string;
		/** Accessible label for the menu bar (default: both directions). */
		name?: string;
		mode?: Direction;
		directions: Record<Direction, string>;
		labels: Record<Direction, [string, string]>;
		placeholders: Record<Direction, string>;
		convert: (mode: Direction, input: string) => string;
		/** Plain text for Sample; when decoding, Sample loads it encoded. */
		sample?: string;
		options?: Snippet;
		footer?: Snippet;
	} = $props();

	let input = $state('');
	const encoding = $derived(mode === 'encode');

	// Computed here rather than by Workspace so input that is only spaces still converts.
	const result = $derived.by(() => {
		if (!input) return { output: '', error: '' };
		try {
			return { output: convert(mode, input), error: '' };
		} catch (e) {
			return { output: '', error: (e as Error).message };
		}
	});

	// Decoding needs encoded input, so the sample is the plain text run through the encoder.
	const sample = $derived.by(() => {
		if (encoding) return sampleText;
		try {
			return convert('encode', sampleText) || undefined;
		} catch {
			return undefined;
		}
	});

	function swap() {
		if (!result.output) return;
		input = result.output;
		mode = encoding ? 'decode' : 'encode';
	}
</script>

{#snippet notesBody()}
	{@render footer?.()}
{/snippet}

<Workspace
	{id}
	name={name ?? `${directions.encode} and ${directions.decode.toLowerCase()}`}
	bind:input
	{result}
	inputLabel={labels[mode][0]}
	outputLabel={labels[mode][1]}
	placeholder={`${placeholders[mode]}, drop a file, or press Ctrl+O`}
	accept="text/*,.txt"
	saveName={(base) => `${base}.${encoding ? 'encoded' : 'decoded'}.txt`}
	wrapLines
	{sample}
	okLabel={directions[mode]}
	errorLabel={encoding ? 'Could not convert' : 'Could not decode'}
	notes={footer ? notesBody : undefined}
>
	{#snippet options()}
		<Segmented
			label="Direction"
			size="sm"
			bind:value={mode}
			options={[
				{ value: 'encode', label: directions.encode },
				{ value: 'decode', label: directions.decode }
			]}
		/>
		{@render toolOptions?.()}
	{/snippet}

	{#snippet outputTools({ result: r })}
		<button type="button" class="link push swap" onclick={swap} disabled={!r.output} title="Put the result in the input and switch direction">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h9.5L10 3M13 10.5H3.5L6 13" /></svg>
			Swap
		</button>
	{/snippet}

</Workspace>

<style>
	.swap {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.swap svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
