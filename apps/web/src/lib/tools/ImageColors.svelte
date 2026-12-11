<script lang="ts">
	import { dominantColors, toHex, toHslString, toRgbString, toOklchString, type Rgb, type Swatch } from '@concat/core';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	const MAX = 2048;
	let error = $state('');
	let loaded = $state(false);
	let size = $state({ w: 0, h: 0 });
	let hover = $state<Rgb | null>(null);
	let hoverAt = $state({ x: 0, y: 0 });
	let picked = $state<Rgb[]>([]);
	let palette = $state<Swatch[]>([]);
	let count = $state<'4' | '6' | '8' | '10'>('6');
	let view: HTMLCanvasElement;
	let pixels: ImageData | null = null;

	async function open(files: PickedFile[]) {
		const f = files[0]?.file;
		if (!f) return;
		error = '';
		try {
			const bmp = await createImageBitmap(f);
			const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
			const w = Math.max(1, Math.round(bmp.width * k));
			const h = Math.max(1, Math.round(bmp.height * k));
			view.width = w;
			view.height = h;
			const ctx = view.getContext('2d', { willReadFrequently: true })!;
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(bmp, 0, 0, w, h);
			bmp.close();
			pixels = ctx.getImageData(0, 0, w, h);
			size = { w, h };
			picked = [];
			loaded = true;
			extract();
		} catch {
			error = 'This file couldn’t be opened as an image.';
		}
	}

	function extract() {
		if (pixels) palette = dominantColors(pixels.data, Number(count));
	}

	$effect(() => {
		void count;
		extract();
	});

	function at(e: PointerEvent): Rgb | null {
		if (!pixels) return null;
		const r = view.getBoundingClientRect();
		const x = Math.floor(((e.clientX - r.left) / r.width) * pixels.width);
		const y = Math.floor(((e.clientY - r.top) / r.height) * pixels.height);
		if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) return null;
		hoverAt = { x: e.clientX - r.left, y: e.clientY - r.top };
		const o = (y * pixels.width + x) * 4;
		const d = pixels.data;
		return { r: d[o] / 255, g: d[o + 1] / 255, b: d[o + 2] / 255, alpha: Math.round((d[o + 3] / 255) * 100) / 100 };
	}

	function pick(e: PointerEvent) {
		const c = at(e);
		if (!c) return;
		const hex = toHex(c);
		picked = [c, ...picked.filter((p) => toHex(p) !== hex)].slice(0, 12);
	}

	const rgbOf = (s: Swatch): Rgb => ({ r: s.r / 255, g: s.g / 255, b: s.b / 255, alpha: 1 });
	const css = $derived(palette.map((s, i) => `  --color-${i + 1}: ${s.hex};`).join('\n'));
	const ink = (c: Rgb) => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 0.6 ? '#111' : '#fff');
</script>

<FileDrop accept="image/*" onfiles={open} compact={loaded} title={loaded ? 'Open another image' : 'Choose an image, drop it here, or paste'} hint="The image is read in this tab and never uploaded." />

{#if error}<p class="notice is-error top" role="alert">{error}</p>{/if}

<div class="layout" class:hidden={!loaded}>
	<div class="stage">
		<canvas
			bind:this={view}
			class="img"
			onpointermove={(e) => (hover = at(e))}
			onpointerleave={() => (hover = null)}
			onpointerdown={pick}
			aria-label="Image. Click a point to pick its color."
		></canvas>
		{#if hover}
			<div class="loupe" style:left="{hoverAt.x}px" style:top="{hoverAt.y}px" style:background={toHex(hover)} style:color={ink(hover)}>
				{toHex(hover)}
			</div>
		{/if}
		{#if loaded}<p class="dim">{size.w} × {size.h}{size.w === MAX || size.h === MAX ? ' (scaled down for picking)' : ''}</p>{/if}
	</div>

	<div class="side">
		<section class="card" aria-labelledby="ic-picked">
			<div class="card-head">
				<h2 class="card-title" id="ic-picked">Picked</h2>
				{#if picked.length}
					<div class="card-actions"><button type="button" class="btn quiet" onclick={() => (picked = [])}>Clear</button></div>
				{/if}
			</div>
			{#if !picked.length}
				<p class="empty">Click the image to pick a color.</p>
			{:else}
				<ul class="picked">
					{#each picked as c (toHex(c))}
						<li>
							<span class="chip" style:background={toHex(c)}></span>
							<div class="vals">
								{#each [toHex(c), toRgbString(c), toHslString(c), toOklchString(c)] as v (v)}
									<span class="v"><code>{v}</code><CopyButton value={v} label="Copy {v}" compact /></span>
								{/each}
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
</div>

{#if loaded && palette.length}
	<section class="card pal" aria-labelledby="ic-pal">
		<div class="card-head">
			<h2 class="card-title" id="ic-pal">Main colors</h2>
			<Segmented
				label="Number of colors"
				size="sm"
				bind:value={count}
				options={[
					{ value: '4', label: '4' },
					{ value: '6', label: '6' },
					{ value: '8', label: '8' },
					{ value: '10', label: '10' }
				]}
			/>
			<div class="card-actions"><CopyButton value={`:root {\n${css}\n}`} label="Copy as CSS" /></div>
		</div>
		<div class="bar" aria-hidden="true">
			{#each palette as s (s.hex)}<span style:background={s.hex} style:flex-grow={s.share}></span>{/each}
		</div>
		<ul class="swatches">
			{#each palette as s (s.hex)}
				<li>
					<span class="sw" style:background={s.hex} style:color={ink(rgbOf(s))}>{Math.round(s.share * 100)}%</span>
					<span class="v"><code>{s.hex}</code><CopyButton value={s.hex} label="Copy {s.hex}" compact /></span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="notes">
	<p>
		Picking reads the exact pixel under the pointer. Large images are scaled to at most {MAX} pixels on the long side first,
		which blends neighboring pixels slightly; for flat areas of color that makes no difference. Transparent pixels give an
		alpha value below 1.
	</p>
	<p>
		The main colors come from median cut: the image’s colors are split again and again along the channel where they differ
		most, then each group is averaged. The percentage is how much of the image a color covers. Nearly identical results are
		merged, so you may get fewer colors than asked for on simple images.
	</p>
</div>

<style>
	.top {
		margin-top: 16px;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(280px, 2fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.hidden {
		display: none;
	}
	.stage {
		position: relative;
	}
	.img {
		display: block;
		max-width: 100%;
		max-height: 70vh;
		border-radius: var(--radius-sm);
		cursor: crosshair;
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.loupe {
		position: absolute;
		transform: translate(12px, -36px);
		padding: 4px 10px;
		border: 2px solid #fff;
		border-radius: 6px;
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.3);
		font-family: var(--font-mono);
		font-size: 12.5px;
		pointer-events: none;
		white-space: nowrap;
	}
	.dim {
		margin: 8px 0 0;
		font-size: 12.5px;
		color: var(--faint);
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.picked {
		margin: 0;
		padding: 0;
		list-style: none;
		max-height: 60vh;
		overflow: auto;
	}
	.picked li {
		display: flex;
		gap: 14px;
		padding: 12px 16px 12px 24px;
		border-top: 1px solid var(--line);
	}
	.picked li:first-child {
		border-top: 0;
	}
	.chip {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
	}
	.vals {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.v {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
	}
	.pal {
		margin-top: 20px;
	}
	.bar {
		display: flex;
		height: 40px;
		margin: 16px 24px 0;
		border-radius: 8px;
		overflow: hidden;
	}
	.bar span {
		flex-basis: 0;
	}
	.swatches {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 14px;
		margin: 0;
		padding: 16px 24px 20px;
		list-style: none;
	}
	.swatches li {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.sw {
		display: flex;
		align-items: flex-end;
		height: 64px;
		padding: 6px 8px;
		border-radius: 8px;
		font-size: 12px;
		font-weight: 600;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.1);
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
