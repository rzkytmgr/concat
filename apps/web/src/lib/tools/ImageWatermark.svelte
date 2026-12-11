<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { composite, encodePng, formatLabel, placements, type Anchor, type Pixels } from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';
	import ImageDrop from '#lib/components/ImageDrop.svelte';
	import SaveImage from '#lib/components/SaveImage.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { resizeImage } from '#lib/image/client.js';
	import { copyPixels, loadSource, previewUrl, renderText } from '#lib/image/source.js';
	import type { Decoded } from '#lib/image/types.js';

	let file = $state<File | null>(null);
	let src = $state.raw<Decoded | null>(null);
	let url = $state('');
	let error = $state('');
	let loading = $state(false);
	let shown = $state(0);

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

	async function openLogo(files: File[]) {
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
	const ds = $derived(src && shown ? shown / src.width : 1);

	function render(): Pixels {
		if (!src) throw new Error('Open an image first.');
		const out = copyPixels(src);
		if (overlay) for (const [x, y] of spots) composite(out, overlay, x, y, opacity / 100);
		return out;
	}
</script>

{#if !src}
	<ImageDrop onfiles={open} title={loading ? 'Opening…' : 'Choose the image to watermark'} />
	{#if error}<p class="notice is-error" role="alert">{error}</p>{/if}
{:else}
	<div class="layout">
		<section class="card" aria-label="Preview">
			<div class="card-head">
				<h2 class="card-title">Preview</h2>
				<span class="hint">{file?.name} · {formatLabel[src.format]} · {src.width} × {src.height}</span>
				<div class="card-actions"><button type="button" class="btn quiet" onclick={() => (src = null)}>Open another</button></div>
			</div>
			<div class="stage">
				<div class="frame">
					<img bind:clientWidth={shown} src={url} alt="Watermark preview" />
					{#if overlayUrl}
						{#each spots as [x, y], i (i)}
							<img class="mark" src={overlayUrl} alt="" style:left="{x * ds}px" style:top="{y * ds}px" style:width="{(overlay?.width ?? 0) * ds}px" style:opacity={opacity / 100} />
						{/each}
					{/if}
				</div>
			</div>
		</section>

		<div class="side">
			<section class="card" aria-labelledby="wm-what">
				<div class="card-head">
					<h2 class="card-title" id="wm-what">Watermark</h2>
					<div class="card-actions">
						<Segmented label="Kind" size="sm" bind:value={kind} options={[{ value: 'text', label: 'Text' }, { value: 'logo', label: 'Logo' }]} />
					</div>
				</div>
				<div class="card-body stack">
					{#if kind === 'text'}
						<div class="field">
							<label class="field-label" for="wm-text">Text</label>
							<textarea id="wm-text" class="input area" rows="2" bind:value={text}></textarea>
						</div>
						<div class="grid2">
							<div class="field">
								<label class="field-label" for="wm-font">Font</label>
								<Dropdown id="wm-font" variant="field" label="Font" bind:value={family} options={families} />
							</div>
							<ColorField id="wm-color" label="Colour" bind:value={color} />
						</div>
						<div class="field">
							<label class="field-label" for="wm-size">Size <output>{sizePct}% of width</output></label>
							<input id="wm-size" type="range" min="1" max="20" step="0.5" bind:value={sizePct} />
						</div>
						<label class="switch"><input type="checkbox" bind:checked={bold} /> Bold</label>
						<div class="field">
							<label class="field-label" for="wm-rot">Angle <output>{rotate}°</output></label>
							<input id="wm-rot" type="range" min="-90" max="90" bind:value={rotate} />
						</div>
					{:else}
						<ImageDrop compact onfiles={openLogo} title={logo ? `${logoName} · choose another` : 'Choose a logo (PNG with transparency works best)'} />
						<div class="field">
							<label class="field-label" for="wm-lsize">Size <output>{logoPct}% of width</output></label>
							<input id="wm-lsize" type="range" min="2" max="80" bind:value={logoPct} />
						</div>
					{/if}
					<div class="field">
						<label class="field-label" for="wm-op">Opacity <output>{opacity}%</output></label>
						<input id="wm-op" type="range" min="5" max="100" bind:value={opacity} />
					</div>
				</div>
			</section>

			<section class="card" aria-labelledby="wm-where">
				<div class="card-head">
					<h2 class="card-title" id="wm-where">Placement</h2>
					<div class="card-actions"><label class="switch"><input type="checkbox" bind:checked={tile} /> Repeat across</label></div>
				</div>
				<div class="card-body stack">
					{#if tile}
						<div class="field">
							<label class="field-label" for="wm-gap">Spacing <output>{gapPct}%</output></label>
							<input id="wm-gap" type="range" min="0" max="40" bind:value={gapPct} />
							<span class="field-help">Repeated marks are harder to crop out. An angle of −30° is a common choice.</span>
						</div>
					{:else}
						<div class="pos" role="radiogroup" aria-label="Position">
							{#each anchors as a (a)}
								<button type="button" role="radio" aria-checked={anchor === a} aria-label={a} class:on={anchor === a} onclick={() => (anchor = a)}><span></span></button>
							{/each}
						</div>
						<div class="field">
							<label class="field-label" for="wm-m">Margin <output>{marginPct}%</output></label>
							<input id="wm-m" type="range" min="0" max="20" step="0.5" bind:value={marginPct} />
						</div>
					{/if}
				</div>
			</section>

			<section class="card" aria-labelledby="wm-save">
				<div class="card-head"><h2 class="card-title" id="wm-save">Save</h2></div>
				<div class="card-body">
					<SaveImage {src} name={file?.name ?? 'image'} suffix="watermarked" {render} disabled={!overlay} />
				</div>
			</section>
		</div>
	</div>
{/if}

<div class="notes">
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
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 20px;
		align-items: start;
	}
	.stage {
		display: flex;
		justify-content: center;
		padding: 20px;
		background: repeating-conic-gradient(var(--hover) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
		border-radius: 0 0 var(--radius-lg) var(--radius-lg);
	}
	.frame {
		position: relative;
		display: inline-block;
		line-height: 0;
		overflow: hidden;
	}
	.frame > img:first-child {
		min-width: min(420px, 55vw);
		max-width: 100%;
		max-height: 70vh;
	}
	.mark {
		position: absolute;
		max-width: none;
		pointer-events: none;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.grid2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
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
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
