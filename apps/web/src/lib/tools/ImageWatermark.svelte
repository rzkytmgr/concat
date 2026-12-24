<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { composite, encodePng, formatLabel, placements, type Anchor, type Pixels } from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import SaveImage from '#lib/components/SaveImage.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { resizeImage } from '#lib/image/client.js';
	import { copyPixels, loadSource, previewUrl, renderText } from '#lib/image/source.js';
	import { sampleFile } from '#lib/image/sample.js';
	import type { Decoded } from '#lib/image/types.js';

	let file = $state<File | null>(null);
	let src = $state.raw<Decoded | null>(null);
	let url = $state('');
	let error = $state('');
	let loading = $state(false);
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let saver: SaveImage | undefined = $state();
	let logoPicker: HTMLInputElement | undefined = $state();

	let kind = $state<'text' | 'logo'>('text');
	let text = $state(`© ${new Date().getFullYear()} Your name`);
	let family = $state('system-ui, sans-serif');
	let sizePct = $state(4);
	let bold = $state(true);
	let color = $state('#ffffff');
	let rotate = $state(0);
	let logo = $state.raw<Pixels | null>(null);
	let logoName = $state('');
	let logoPct = $state(20);
	let opacity = $state(60);
	let anchor = $state<Anchor>('br');
	let marginPct = $state(3);
	let tile = $state(false);
	let gapPct = $state(8);

	const families = [
		{ value: 'system-ui, sans-serif', label: 'Sans-serif' },
		{ value: 'Georgia, "Times New Roman", serif', label: 'Serif' },
		{ value: 'ui-monospace, Menlo, Consolas, monospace', label: 'Monospace' },
		{ value: '"Brush Script MT", "Segoe Script", cursive', label: 'Script' }
	];
	const anchors: Anchor[] = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];

	async function open(files: File[]) {
		if (!files[0]) return;
		error = '';
		loading = true;
		try {
			const s = await loadSource(files[0]);
			file = files[0];
			src = s;
			if (url) URL.revokeObjectURL(url);
			url = await previewUrl(s);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		loading = false;
	}

	async function sample() {
		open([await sampleFile()]);
	}

	async function openLogo(files: File[]) {
		if (!files[0]) return;
		try {
			const d = await loadSource(files[0]);
			logo = { width: d.width, height: d.height, data: d.data };
			logoName = files[0].name;
			kind = 'logo';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	let overlay = $state.raw<Pixels | null>(null);
	let overlayUrl = $state('');
	let seq = 0;

	$effect(() => {
		if (!src) return;
		const W = src.width;
		const job = ++seq;
		const settings = { kind, text, family, sizePct, bold, color, rotate, logo, logoPct };
		const t = setTimeout(async () => {
			let o: Pixels | null = null;
			try {
				if (settings.kind === 'text') {
					o = settings.text.trim() ? renderText({ text: settings.text, family: settings.family, size: (W * settings.sizePct) / 100, bold: settings.bold, color: settings.color, rotate: settings.rotate }) : null;
				} else if (settings.logo) {
					const w = Math.max(1, Math.round((W * settings.logoPct) / 100));
					const h = Math.max(1, Math.round((w * settings.logo.height) / settings.logo.width));
					o = await resizeImage(settings.logo, w, h);
				}
			} catch (e) {
				error = e instanceof Error ? e.message : String(e);
			}
			if (job !== seq) return;
			overlay = o;
			if (overlayUrl) URL.revokeObjectURL(overlayUrl);
			overlayUrl = o ? URL.createObjectURL(new Blob([encodePng(o, 1)], { type: 'image/png' })) : '';
		}, 120);
		return () => clearTimeout(t);
	});

	const spots = $derived(
		src && overlay
			? placements(src.width, src.height, overlay.width, overlay.height, {
					anchor,
					margin: (Math.min(src.width, src.height) * marginPct) / 100,
					tile,
					gap: (src.width * gapPct) / 100
				})
			: []
	);
	// Screen pixels per image pixel: the image fits the stage and is never shown larger than it is.
	const ds = $derived(src && stageWidth && stageHeight ? Math.min(1, stageWidth / src.width, stageHeight / src.height) : 1);

	function render(): Pixels {
		if (!src) throw new Error('Open an image first.');
		const out = copyPixels(src);
		if (overlay) for (const [x, y] of spots) composite(out, overlay, x, y, opacity / 100);
		return out;
	}
</script>

<CanvasWorkspace
	id="watermark"
	name="Add a watermark"
	loaded={!!src}
	{error}
	onfiles={open}
	onsample={sample}
	onsave={() => saver?.save()}
	saveDisabled={!overlay}
	saveTitle={overlay ? 'Save the watermarked image (Ctrl+S)' : 'Type a text or choose a logo first'}
	emptyTitle={loading ? 'Opening…' : 'Choose the image to watermark'}
	emptyHint="Drop it here or paste it. It is watermarked in this tab and never uploaded."
	sideWidth={340}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet options()}
		<label class="switch"><input type="checkbox" bind:checked={tile} /> Repeat across</label>
	{/snippet}

	{#snippet stage()}
		{#if src}
			<div class="frame" style:width="{src.width * ds}px" style:height="{src.height * ds}px">
				<img src={url} alt="Watermark preview" draggable="false" style:width="{src.width * ds}px" style:height="{src.height * ds}px" />
				{#if overlayUrl}
					{#each spots as [x, y], i (i)}
						<img class="mark" src={overlayUrl} alt="" style:left="{x * ds}px" style:top="{y * ds}px" style:width="{(overlay?.width ?? 0) * ds}px" style:opacity={opacity / 100} />
					{/each}
				{/if}
			</div>
		{/if}
	{/snippet}

	{#snippet side()}
		{#if src}
			<section class="side-section" aria-labelledby="wm-what">
				<div class="sec-head">
					<h2 id="wm-what">Watermark</h2>
					<Segmented label="Kind" size="sm" bind:value={kind} options={[{ value: 'text', label: 'Text' }, { value: 'logo', label: 'Logo' }]} />
				</div>
				{#if kind === 'text'}
					<label class="side-field">
						<span>Text</span>
						<textarea id="wm-text" class="input area" rows="2" bind:value={text}></textarea>
					</label>
					<div class="side-field">
						<span>Font</span>
						<Dropdown id="wm-font" variant="field" label="Font" bind:value={family} options={families} />
					</div>
					<ColorField id="wm-color" label="Colour" bind:value={color} />
					<label class="side-field">
						<span>Size <output>{sizePct}% of width</output></span>
						<input id="wm-size" type="range" min="1" max="20" step="0.5" bind:value={sizePct} />
					</label>
					<label class="switch"><input type="checkbox" bind:checked={bold} /> Bold</label>
					<label class="side-field">
						<span>Angle <output>{rotate}°</output></span>
						<input id="wm-rot" type="range" min="-90" max="90" bind:value={rotate} />
					</label>
				{:else}
					<button type="button" class="btn pick" onclick={() => logoPicker?.click()}>
						{logo ? 'Choose another logo' : 'Choose a logo'}
					</button>
					<input bind:this={logoPicker} type="file" accept="image/*,.heic,.heif,.avif,.bmp" hidden onchange={(e) => (openLogo(Array.from(e.currentTarget.files ?? [])), (e.currentTarget.value = ''))} />
					<p class="hint">{logoName || 'A PNG with transparency works best.'}</p>
					<label class="side-field">
						<span>Size <output>{logoPct}% of width</output></span>
						<input id="wm-lsize" type="range" min="2" max="80" bind:value={logoPct} />
					</label>
				{/if}
				<label class="side-field">
					<span>Opacity <output>{opacity}%</output></span>
					<input id="wm-op" type="range" min="5" max="100" bind:value={opacity} />
				</label>
			</section>

			<section class="side-section" aria-labelledby="wm-where">
				<h2 id="wm-where">Placement</h2>
				{#if tile}
					<label class="side-field">
						<span>Spacing <output>{gapPct}%</output></span>
						<input id="wm-gap" type="range" min="0" max="40" bind:value={gapPct} />
					</label>
					<p class="hint">Repeated marks are harder to crop out. An angle of −30° is a common choice.</p>
				{:else}
					<div class="pos" role="radiogroup" aria-label="Position">
						{#each anchors as a (a)}
							<button type="button" role="radio" aria-checked={anchor === a} aria-label={a} class:on={anchor === a} onclick={() => (anchor = a)}><span></span></button>
						{/each}
					</div>
					<label class="side-field">
						<span>Margin <output>{marginPct}%</output></span>
						<input id="wm-m" type="range" min="0" max="20" step="0.5" bind:value={marginPct} />
					</label>
				{/if}
			</section>

			<section class="side-section" aria-labelledby="wm-save">
				<h2 id="wm-save">Save</h2>
				<SaveImage bind:this={saver} {src} name={file?.name ?? 'image'} suffix="watermarked" {render} disabled={!overlay} />
			</section>
		{/if}
	{/snippet}

	{#snippet status()}
		{#if src}
			<span class="ws-file">{file?.name}</span>
			<span class="ws-counts">
				<span>{formatLabel[src.format]}</span>
				<span>Image {src.width} × {src.height}</span>
				{#if overlay}<span>{spots.length} {spots.length === 1 ? 'mark' : 'marks'} of {overlay.width} × {overlay.height}</span>{/if}
				<span>{Math.round(ds * 100)}%</span>
			</span>
			{#if !overlay}<span class="ws-note">No watermark yet</span>{/if}
		{:else}
			<span>No image open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		The photo itself never goes through the browser’s canvas: it is decoded by a WebAssembly codec and the watermark is
		blended onto it in JavaScript, pixel by pixel. Only the letters of a text watermark are drawn with a canvas,
		because that is how a browser turns a font into pixels; they are drawn on their own, separate layer. A logo
		doesn’t need a canvas at all.
	</p>
	<p>
		Sizes are relative to the image width, so the same settings look the same on a phone photo and a scan. Fonts come
		from your system, so “Script” looks different on Windows, macOS and Linux.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.frame {
		position: relative;
		display: inline-block;
		line-height: 0;
		overflow: hidden;
	}
	.frame {
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.frame > img:first-child {
		display: block;
		max-width: none;
	}
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.sec-head h2 {
		margin: 0;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.pick {
		justify-content: center;
		width: 100%;
	}
	.hint {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
		overflow-wrap: anywhere;
	}
	.switch {
		font-size: 13.5px;
	}
	.mark {
		position: absolute;
		max-width: none;
		pointer-events: none;
	}
	.area {
		height: auto;
		padding: 10px 12px;
		resize: vertical;
	}
	output {
		margin-left: 6px;
		color: var(--text);
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
	}
	.pos {
		display: grid;
		grid-template-columns: repeat(3, 36px);
		gap: 4px;
	}
	.pos button {
		display: grid;
		place-items: center;
		width: 36px;
		height: 28px;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: var(--card);
		cursor: pointer;
	}
	.pos span {
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: var(--line-strong);
	}
	.pos button.on {
		border-color: var(--text);
	}
	.pos button.on span {
		background: var(--text);
	}
</style>
