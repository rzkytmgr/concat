<script lang="ts">
	import { onMount } from 'svelte';

	let {
		onfiles,
		multiple = false,
		accept = 'image/*,.heic,.heif,.avif,.ico,.bmp',
		title = 'Choose an image, drop one here, or paste',
		compact = false
	}: {
		onfiles: (files: File[]) => void;
		multiple?: boolean;
		accept?: string;
		title?: string;
		compact?: boolean;
	} = $props();

	let input: HTMLInputElement | undefined = $state();
	let dragging = $state(false);

	export function open() {
		input?.click();
	}

	onMount(() => {
		const onpaste = (e: ClipboardEvent) => {
			const t = e.target as HTMLElement | null;
			if (t?.closest('input, textarea, [contenteditable]')) return;
			const files = [...(e.clipboardData?.files ?? [])];
			if (files.length) {
				e.preventDefault();
				onfiles(multiple ? files : files.slice(0, 1));
			}
		};
		window.addEventListener('paste', onpaste);
		return () => window.removeEventListener('paste', onpaste);
	});
</script>

<button
	type="button"
	class="drop"
	class:compact
	class:dragging
	onclick={() => input?.click()}
	ondragover={(e) => (e.preventDefault(), (dragging = true))}
	ondragleave={() => (dragging = false)}
	ondrop={(e) => {
		e.preventDefault();
		dragging = false;
		const files = [...(e.dataTransfer?.files ?? [])];
		if (files.length) onfiles(multiple ? files : files.slice(0, 1));
	}}
>
	<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M3.5 13v3h13v-3" /></svg>
	<strong>{title}</strong>
	{#if !compact}
		<span>JPEG, PNG, WebP, AVIF, HEIC, BMP or ICO. Files are read in this tab and never uploaded.</span>
	{/if}
</button>
<input
	bind:this={input}
	type="file"
	{accept}
	{multiple}
	hidden
	onchange={(e) => {
		const files = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = '';
		if (files.length) onfiles(files);
	}}
/>

<style>
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: 220px;
		padding: 28px;
		border: 1.5px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--card);
		font: inherit;
		color: var(--muted);
		text-align: center;
		cursor: pointer;
	}
	.drop.compact {
		min-height: 0;
		padding: 18px;
		flex-direction: row;
	}
	.drop:hover,
	.drop.dragging {
		background: var(--well);
	}
	.drop.dragging {
		border-color: var(--accent);
	}
	svg {
		width: 30px;
		height: 30px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.compact svg {
		width: 20px;
		height: 20px;
	}
	strong {
		color: var(--text);
		font-weight: 600;
	}
	span {
		max-width: 420px;
		font-size: 13.5px;
	}
</style>
