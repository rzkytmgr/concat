<script lang="ts">
	import type { Snippet } from 'svelte';

	// The full-window layout for the image editors (see workspaceTools in site.ts): a menu bar
	// with Open, Save and the tool's own actions and options, a large stage for the image, a
	// side panel for exact numbers and export settings, and a status bar. Images come from Open,
	// drag and drop onto the stage, or paste. The tool draws the stage itself; it gets the space
	// it has, so it can scale the image to fit.
	let {
		id,
		name,
		accept = 'image/*,.heic,.heif,.avif,.ico,.bmp',
		multiple = false,
		optionsAlways = false,
		openTitle = 'Open an image (Ctrl+O)',
		loaded,
		error = '',
		onfiles,
		onsample,
		onsave,
		saveDisabled = false,
		saveTitle = 'Download the result (Ctrl+S)',
		emptyTitle = 'Choose an image, drop it here, or paste one',
		emptyHint = 'It stays in this tab and is never uploaded.',
		actions,
		options,
		stage,
		side,
		status,
		notes,
		sideWidth = 300,
		stageWidth = $bindable(0),
		stageHeight = $bindable(0)
	}: {
		id: string;
		/** Tool name, for the menu bar's accessible label. */
		name: string;
		accept?: string;
		/** Show the options before an image is open, e.g. a mode switch. */
		optionsAlways?: boolean;
		/** Open, drop and paste take several files at once. */
		multiple?: boolean;
		openTitle?: string;
		/** Whether an image is open; the stage shows a drop zone until then. */
		loaded: boolean;
		/** A problem to show above the stage, e.g. a file that isn't an image. */
		error?: string;
		onfiles: (files: File[]) => void;
		/** Loads a built-in example image; no Sample button without it. */
		onsample?: () => void;
		onsave?: () => void;
		saveDisabled?: boolean;
		saveTitle?: string;
		emptyTitle?: string;
		emptyHint?: string;
		/** Buttons after Save in the menu bar, e.g. rotate and flip. Use class="ws-mb". */
		actions?: Snippet;
		/** The tool's own controls, on the right of the menu bar. */
		options?: Snippet;
		/** The image and its handles, given the stage's inner size in CSS pixels. */
		stage: Snippet<[{ width: number; height: number }]>;
		/** The side panel: numbers, export format, the download button. */
		side?: Snippet;
		/** Status bar items after the file name. */
		status?: Snippet;
		notes?: Snippet;
		/** Width of the side panel in CSS pixels. */
		sideWidth?: number;
		/** The stage's inner size, for tools that need it in their script (e.g. to scale pointer moves). */
		stageWidth?: number;
		stageHeight?: number;
	} = $props();

	const PAD = 32;
	let stageW = $state(0);
	let stageH = $state(0);
	let dragging = $state(false);
	let picker: HTMLInputElement;

	$effect(() => {
		stageWidth = Math.max(0, stageW - PAD * 2);
		stageHeight = Math.max(0, stageH - PAD * 2);
	});

	function pick(list: FileList | null | undefined) {
		const files = Array.from(list ?? []);
		if (files.length) onfiles(files);
	}
	function ondrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		pick(e.dataTransfer?.files);
	}
	function onpaste(e: ClipboardEvent) {
		const t = e.target as HTMLElement | null;
		if (t?.closest('input, textarea, [contenteditable]')) return;
		const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
		if (!files.length) return;
		e.preventDefault();
		onfiles(files);
	}
	function onkeydown(e: KeyboardEvent) {
		if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
		const key = e.key.toLowerCase();
		if (key === 'o') {
			e.preventDefault();
			picker.click();
		} else if (key === 's' && onsave && loaded && !saveDisabled) {
			e.preventDefault();
			onsave();
		}
	}
</script>

<svelte:window {onkeydown} {onpaste} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label={name}>
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => picker.click()} title={openTitle}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
				Open
			</button>
			{#if onsave}
				<button type="button" class="ws-mb" onclick={onsave} disabled={!loaded || saveDisabled} title={saveTitle}>
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
					Save
				</button>
			{/if}
			{#if onsample}
				<button type="button" class="ws-mb" onclick={onsample} title="Load an example image">Sample</button>
			{/if}
			{#if loaded && actions}
				<span class="ws-sep" aria-hidden="true"></span>
				{@render actions()}
			{/if}
			<input bind:this={picker} type="file" {accept} {multiple} hidden onchange={(e) => (pick(e.currentTarget.files), (e.currentTarget.value = ''))} />
		</div>
		{#if (loaded || optionsAlways) && options}
			<div class="ws-group ws-options">{@render options()}</div>
		{/if}
	</div>

	{#if error}
		<div class="ws-alert" role="alert">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
			<p>{error}</p>
		</div>
	{/if}

	<div class="body" class:with-side={loaded && side} style:--side-w="{sideWidth}px">
		<section
			class="stage"
			class:dragging
			aria-label="Image"
			bind:clientWidth={stageW}
			bind:clientHeight={stageH}
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={(e) => {
				if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) dragging = false;
			}}
			{ondrop}
		>
			{#if loaded}
				{@render stage({ width: stageWidth, height: stageHeight })}
			{:else}
				<button type="button" class="empty" onclick={() => picker.click()} id="{id}-open">
					<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M4 17l5-5 4 4 2.5-2.5L20 18" /></svg>
					<strong>{emptyTitle}</strong>
					<span>{emptyHint}</span>
				</button>
			{/if}
			{#if dragging}<div class="drop" aria-hidden="true">{multiple ? 'Drop the images to add them' : 'Drop the image to open it'}</div>{/if}
		</section>
		{#if loaded && side}
			<aside class="side ws-side" aria-label="Settings">{@render side()}</aside>
		{/if}
	</div>

	<footer class="ws-status">
		{@render status?.()}
		<span class="ws-local">Edited in this tab · nothing is uploaded</span>
	</footer>
</div>

{#if notes}
	<div class="ws-notes">
		<div class="notes">{@render notes()}</div>
	</div>
{/if}

<style>
	/* The stage takes the space; the side panel keeps a fixed width on the right. */
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.body.with-side {
		grid-template-columns: minmax(0, 1fr) var(--side-w, 300px);
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		padding: 32px;
		overflow: hidden;
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		width: min(520px, 100%);
		padding: 48px 32px;
		border: 2px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--card);
		font: inherit;
		color: var(--text);
		cursor: pointer;
	}
	.empty:hover {
		border-color: var(--muted);
	}
	.empty:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.empty svg {
		width: 36px;
		height: 36px;
		margin-bottom: 6px;
		fill: none;
		stroke: var(--muted);
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.empty strong {
		font-size: 15px;
		font-weight: 600;
	}
	.empty span {
		font-size: 13px;
		color: var(--faint);
	}
	.drop {
		position: absolute;
		inset: 12px;
		display: grid;
		place-items: center;
		border: 2px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		background: color-mix(in srgb, var(--card) 85%, transparent);
		font-size: 14px;
		font-weight: 500;
		pointer-events: none;
	}
	.side {
		border-left: 1px solid var(--line);
		background: var(--card);
	}
	@media (max-width: 960px) {
		.body.with-side {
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
