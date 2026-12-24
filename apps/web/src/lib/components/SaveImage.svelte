<script lang="ts">
	import type { Pixels } from '@concat/core';
	import EncodeFields from '#lib/components/EncodeFields.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes, baseName } from '#lib/image/client.js';
	import { blobOf, defaultOptions, finish, resolve, type OutChoice } from '#lib/image/pipeline.js';
	import { outInfo, type Decoded, type EncodeOptions } from '#lib/image/types.js';

	let {
		src,
		name,
		suffix,
		render,
		disabled = false,
		label = 'Save image'
	}: {
		src: Decoded;
		name: string;
		suffix: string;
		render: () => Promise<Pixels> | Pixels;
		disabled?: boolean;
		label?: string;
	} = $props();

	let choice = $state<OutChoice>('same');
	let options = $state<EncodeOptions>({ ...defaultOptions(), quality: 90 });
	let keepIcc = $state(true);
	let keepExif = $state(false);
	let busy = $state(false);
	let result = $state('');
	let error = $state('');

	/** Also called by a tool's menu bar Save button, through bind:this. */
	export async function save() {
		if (busy) return;
		busy = true;
		error = '';
		result = '';
		try {
			const pixels = await render();
			const o = resolve(choice, src.format, $state.snapshot(options));
			const out = await finish(src, pixels, o, { keepIcc, keepExif });
			const file = `${baseName(name)}-${suffix}.${outInfo[o.format].ext}`;
			download(file, blobOf(out.bytes, o.format));
			result = `Saved ${file}: ${pixels.width} × ${pixels.height}, ${formatBytes(out.bytes.length)}.`;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		busy = false;
	}
</script>

<div class="save">
	<EncodeFields bind:choice bind:options allowSame idPrefix="save-{suffix}" />
	<label class="switch"><input type="checkbox" bind:checked={keepIcc} /> Keep the colour profile</label>
	<label class="switch"><input type="checkbox" bind:checked={keepExif} /> Keep EXIF (camera, date), without GPS</label>
	<button type="button" class="btn primary" onclick={save} disabled={disabled || busy}>{busy ? 'Working…' : label}</button>
	{#if result}<p class="ok" role="status">{result}</p>{/if}
	{#if error}<p class="notice is-error" role="alert">{error}</p>{/if}
</div>

<style>
	.save {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.ok {
		margin: 0;
		font-size: 13.5px;
		color: var(--success);
	}
</style>
