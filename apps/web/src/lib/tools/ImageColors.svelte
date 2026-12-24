<script lang="ts">
	import { dominantColors, toHex, toHslString, toRgbString, toOklchString, type Rgb, type Swatch } from '@concat/core';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { sampleCanvas } from '#lib/image/sample.js';

	const MAX = 2048;
	let error = $state('');
	let name = $state('');
	let hover = $state<Rgb | null>(null);
	let hoverAt = $state({ x: 0, y: 0 });
	let hoverPx = $state({ x: 0, y: 0 });
	let picked = $state<Rgb[]>([]);
	let palette = $state<Swatch[]>([]);
	let count = $state<'4' | '6' | '8' | '10'>('6');
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let view: HTMLCanvasElement | undefined = $state();
	// The pixels are read once from an offscreen canvas; the canvas on the stage only shows them.
	let pixels = $state.raw<ImageData | null>(null);
	let scaled = $state(false);

	function load(src: CanvasImageSource & { width: number; height: number }, fileName: string) {
		const k = Math.min(1, MAX / Math.max(src.width, src.height));
		const w = Math.max(1, Math.round(src.width * k));
		const h = Math.max(1, Math.round(src.height * k));
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		const ctx = c.getContext('2d', { willReadFrequently: true })!;
		ctx.drawImage(src, 0, 0, w, h);
		pixels = ctx.getImageData(0, 0, w, h);
		scaled = k < 1;
		name = fileName;
		picked = [];
		hover = null;
	}

	async function open(files: File[]) {
		const f = files[0];
		if (!f) return;
		error = '';
		try {
			const bmp = await createImageBitmap(f);
			load(bmp, f.name);
			bmp.close();
		} catch {
			error = 'This file couldn’t be opened as an image.';
		}
	}

	function sample() {
		error = '';
		load(sampleCanvas(), 'landscape.png');
	}

	$effect(() => {
		if (!view || !pixels) return;
		view.width = pixels.width;
		view.height = pixels.height;
		view.getContext('2d')!.putImageData(pixels, 0, 0);
	});

	$effect(() => {
		palette = pixels ? dominantColors(pixels.data, Number(count)) : [];
	});

	// Screen pixels per image pixel: the image fits the stage and is never shown larger than it is.
	const ds = $derived(pixels && stageWidth && stageHeight ? Math.min(1, stageWidth / pixels.width, stageHeight / pixels.height) : 1);

	function at(e: PointerEvent): Rgb | null {
		if (!pixels || !view) return null;
		const r = view.getBoundingClientRect();
		const x = Math.floor(((e.clientX - r.left) / r.width) * pixels.width);
		const y = Math.floor(((e.clientY - r.top) / r.height) * pixels.height);
		if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) return null;
		hoverAt = { x: e.clientX - r.left, y: e.clientY - r.top };
		hoverPx = { x, y };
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
	// Icon-only copy buttons: the panel is narrow and has many values.
	let copied = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	async function copy(v: string) {
		try {
			await navigator.clipboard.writeText(v);
			copied = v;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = ''), 1400);
		} catch {
			copied = '';
		}
	}
	const ink = (c: Rgb) => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 0.6 ? '#111' : '#fff');
</script>

{#snippet cp(v: string)}
	<button type="button" class="cp" class:done={copied === v} onclick={() => copy(v)} title="Copy {v}" aria-label="Copy {v}">
		{#if copied === v}
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
		{:else}
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
		{/if}
	</button>
{/snippet}

<CanvasWorkspace
	id="colors"
	name="Pick colors from an image"
	accept="image/*"
	loaded={!!pixels}
	{error}
	onfiles={open}
	onsample={sample}
	emptyTitle="Choose an image, drop it here, or paste one"
	emptyHint="It is read in this tab and never uploaded."
	sideWidth={320}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Main colors</span>
		<Segmented
			label="Number of main colors"
			size="sm"
			bind:value={count}
			options={[
				{ value: '4', label: '4' },
				{ value: '6', label: '6' },
				{ value: '8', label: '8' },
				{ value: '10', label: '10' }
			]}
		/>
	{/snippet}

	{#snippet stage()}
		{#if pixels}
			<div class="frame" style:width="{pixels.width * ds}px" style:height="{pixels.height * ds}px">
				<canvas
					bind:this={view}
					class="img"
					style:width="{pixels.width * ds}px"
					style:height="{pixels.height * ds}px"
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
			</div>
		{/if}
	{/snippet}

	{#snippet side()}
		<section class="side-section" aria-labelledby="ic-pal">
			<div class="sec-head">
				<h2 id="ic-pal">Main colors</h2>
				{#if palette.length}
					<button type="button" class="ws-link" onclick={() => copy(`:root {\n${css}\n}`)}>{copied.startsWith(':root') ? 'Copied' : 'Copy as CSS'}</button>
				{/if}
			</div>
			<div class="bar" aria-hidden="true">
				{#each palette as s (s.hex)}<span style:background={s.hex} style:flex-grow={s.share}></span>{/each}
			</div>
			<ul class="swatches">
				{#each palette as s (s.hex)}
					<li>
						<span class="chip" style:background={s.hex}></span>
						<code>{s.hex}</code>
						<span class="share">{Math.round(s.share * 100)}%</span>
						{@render cp(s.hex)}
					</li>
				{/each}
			</ul>
		</section>
		<section class="side-section" aria-labelledby="ic-picked">
			<div class="sec-head">
				<h2 id="ic-picked">Picked</h2>
				{#if picked.length}<button type="button" class="ws-link" onclick={() => (picked = [])}>Clear</button>{/if}
			</div>
			{#if !picked.length}
				<p class="empty">Click the image to pick a color.</p>
			{:else}
				<ul class="picked">
					{#each picked as c (toHex(c))}
						<li>
							<span class="chip big" style:background={toHex(c)}></span>
							<div class="vals">
								{#each [toHex(c), toRgbString(c), toHslString(c), toOklchString(c)] as v (v)}
									<span class="v"><code>{v}</code>{@render cp(v)}</span>
								{/each}
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/snippet}

	{#snippet status()}
		{#if pixels}
			<span class="ws-file">{name}</span>
			<span class="ws-counts">
				<span>{pixels.width} × {pixels.height}{scaled ? ' (scaled down)' : ''}</span>
				<span>{Math.round(ds * 100)}%</span>
				{#if hover}<span class="ptr"><i style:background={toHex(hover)}></i>{toHex(hover)} at {hoverPx.x}, {hoverPx.y}</span>{/if}
			</span>
			<span class="ws-note">{picked.length ? `${picked.length} picked` : 'Click the image to pick a color'}</span>
		{:else}
			<span>No image open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</CanvasWorkspace>

<style>
	.frame {
		position: relative;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.img {
		display: block;
		cursor: crosshair;
		touch-action: none;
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
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
	}
	.sec-head h2 {
		margin: 0;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.bar {
		display: flex;
		height: 28px;
		border-radius: 6px;
		overflow: hidden;
	}
	.bar span {
		flex-basis: 0;
	}
	.swatches,
	.picked {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.swatches {
		gap: 4px;
	}
	.swatches li {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13px;
	}
	.swatches code {
		flex: 1;
	}
	.share {
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--faint);
	}
	.chip {
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 5px;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
	}
	.chip.big {
		width: 40px;
		height: 40px;
		border-radius: 8px;
	}
	.empty {
		margin: 0;
		font-size: 13px;
		color: var(--faint);
	}
	.picked li {
		display: flex;
		gap: 12px;
		padding: 10px 0;
		border-top: 1px solid var(--line);
	}
	.picked li:first-child {
		padding-top: 0;
		border-top: 0;
	}
	.vals {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}
	.v {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		font-size: 12.5px;
	}
	.v code {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.cp {
		display: grid;
		flex: none;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.cp:hover {
		background: var(--hover-soft);
		color: var(--text);
	}
	.cp.done {
		color: #30a46c;
	}
	.cp svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ptr {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.ptr i {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.2);
	}
</style>
