<script lang="ts">
	import { applyOrientation, crop as cropPixels, formatLabel, type Pixels } from '@concat/core';
	import { untrack } from 'svelte';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import SaveImage from '#lib/components/SaveImage.svelte';
	import { sampleFile } from '#lib/image/sample.js';
	import { resizeImage } from '#lib/image/client.js';
	import { loadSource, previewUrl } from '#lib/image/source.js';
	import type { Decoded } from '#lib/image/types.js';

	interface Rect {
		x: number;
		y: number;
		w: number;
		h: number;
	}

	let file = $state<File | null>(null);
	let src = $state<Decoded | null>(null);
	let base = $state.raw<Pixels | null>(null);
	let url = $state('');
	let error = $state('');
	let loading = $state(false);

	let rect = $state<Rect>({ x: 0, y: 0, w: 1, h: 1 });
	let ratio = $state('free');
	let outW = $state<number | null>(null);
	let outH = $state<number | null>(null);
	let lock = $state(true);

	let img: HTMLImageElement | undefined = $state();
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let saver: SaveImage | undefined = $state();

	const ratios = [
		{ id: 'free', label: 'Free' },
		{ id: 'orig', label: 'Original' },
		{ id: '1:1', label: '1:1' },
		{ id: '4:3', label: '4:3' },
		{ id: '3:2', label: '3:2' },
		{ id: '16:9', label: '16:9' },
		{ id: '4:5', label: '4:5' },
		{ id: '9:16', label: '9:16' }
	];

	const ratioValue = $derived.by(() => {
		if (!base || ratio === 'free') return null;
		if (ratio === 'orig') return base.width / base.height;
		const [a, b] = ratio.split(':').map(Number);
		return a / b;
	});
	// Screen pixels per image pixel: the image fits the stage and is never shown larger than it is.
	const ds = $derived(base && stageWidth && stageHeight ? Math.min(1, stageWidth / base.width, stageHeight / base.height) : 1);

	// A new aspect ratio centres the largest frame of that shape; Free keeps the frame as it is.
	$effect(() => {
		void ratioValue;
		untrack(applyRatio);
	});

	async function open(files: File[]) {
		const f = files[0];
		if (!f) return;
		error = '';
		loading = true;
		try {
			const s = await loadSource(f);
			file = f;
			src = s;
			await setBase({ width: s.width, height: s.height, data: s.data });
			ratio = 'free';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		loading = false;
	}

	async function setBase(p: Pixels) {
		base = p;
		rect = { x: 0, y: 0, w: p.width, h: p.height };
		outW = outH = null;
		const old = url;
		url = await previewUrl(p);
		if (old) URL.revokeObjectURL(old);
	}

	// Rotating or flipping resets the frame; a chosen aspect ratio is put back on the new image.
	async function transform(o: number) {
		if (!base) return;
		await setBase(applyOrientation(base, o));
		applyRatio();
	}

	async function sample() {
		open([await sampleFile()]);
	}

	function resetCrop() {
		ratio = 'free';
		if (base) rect = { x: 0, y: 0, w: base.width, h: base.height };
		outW = outH = null;
	}

	function applyRatio() {
		if (!base || !ratioValue) return;
		const r = ratioValue;
		let w = base.width;
		let h = w / r;
		if (h > base.height) {
			h = base.height;
			w = h * r;
		}
		rect = { x: Math.round((base.width - w) / 2), y: Math.round((base.height - h) / 2), w: Math.round(w), h: Math.round(h) };
		outW = outH = null;
	}

	type Mode = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'new';
	let drag: { mode: Mode; px: number; py: number; r: Rect } | null = null;

	function pointer(e: PointerEvent) {
		const box = img!.getBoundingClientRect();
		return { x: (e.clientX - box.left) / ds, y: (e.clientY - box.top) / ds };
	}

	function down(e: PointerEvent, mode: Mode) {
		if (!base) return;
		e.preventDefault();
		e.stopPropagation();
		const p = pointer(e);
		drag = { mode, px: p.x, py: p.y, r: { ...rect } };
		if (mode === 'new') drag.r = { x: p.x, y: p.y, w: 0, h: 0 };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function move(e: PointerEvent) {
		if (!drag || !base) return;
		const W = base.width;
		const H = base.height;
		const p = pointer(e);
		const dx = p.x - drag.px;
		const dy = p.y - drag.py;
		const r0 = drag.r;
		if (drag.mode === 'move') {
			rect = { ...r0, x: clamp(r0.x + dx, 0, W - r0.w), y: clamp(r0.y + dy, 0, H - r0.h) };
			return;
		}
		let mode: Mode = drag.mode;
		let l = r0.x, t = r0.y, r = r0.x + r0.w, b = r0.y + r0.h;
		if (mode === 'new') {
			mode = (dy < 0 ? 'n' : 's') + (dx < 0 ? 'w' : 'e') as Mode;
		}
		if (mode.includes('w')) l = clamp(r0.x + dx, 0, r - 1);
		if (mode.includes('e')) r = clamp(r0.x + r0.w + dx, l + 1, W);
		if (mode.includes('n')) t = clamp(r0.y + dy, 0, b - 1);
		if (mode.includes('s')) b = clamp(r0.y + r0.h + dy, t + 1, H);
		if (ratioValue) {
			let w = r - l;
			let h = w / ratioValue;
			const ax = mode.includes('w') ? r : l;
			const ay = mode.includes('n') ? b : t;
			const maxH = mode.includes('n') ? ay : H - ay;
			const maxW = mode.includes('w') ? ax : W - ax;
			if (h > maxH) (h = maxH), (w = h * ratioValue);
			if (w > maxW) (w = maxW), (h = w / ratioValue);
			l = mode.includes('w') ? ax - w : ax;
			t = mode.includes('n') ? ay - h : ay;
			r = l + w;
			b = t + h;
		}
		rect = { x: l, y: t, w: Math.max(1, r - l), h: Math.max(1, b - t) };
	}

	function up() {
		if (!drag) return;
		drag = null;
		rect = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.max(1, Math.round(rect.w)), h: Math.max(1, Math.round(rect.h)) };
		outW = outH = null;
	}

	const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

	function setField(k: keyof Rect, v: number) {
		if (!base || !Number.isFinite(v)) return;
		const r = { ...rect, [k]: Math.round(v) };
		r.w = clamp(r.w, 1, base.width);
		r.h = clamp(r.h, 1, base.height);
		r.x = clamp(r.x, 0, base.width - r.w);
		r.y = clamp(r.y, 0, base.height - r.h);
		rect = r;
		outW = outH = null;
	}

	const finalW = $derived(outW ?? rect.w);
	const finalH = $derived(outH ?? (outW && lock ? Math.max(1, Math.round((outW * rect.h) / rect.w)) : rect.h));

	function setOut(k: 'w' | 'h', v: number) {
		if (!Number.isFinite(v) || v < 1) return;
		v = Math.min(Math.round(v), 16384);
		if (k === 'w') {
			outW = v;
			outH = lock ? Math.max(1, Math.round((v * rect.h) / rect.w)) : (outH ?? rect.h);
		} else {
			outH = v;
			outW = lock ? Math.max(1, Math.round((v * rect.w) / rect.h)) : (outW ?? rect.w);
		}
	}
	const scaleTo = (k: number) => setOut('w', Math.max(1, Math.round(rect.w * k)));

	async function render(): Promise<Pixels> {
		if (!base) throw new Error('Open an image first.');
		const isFull = rect.x === 0 && rect.y === 0 && rect.w === base.width && rect.h === base.height;
		let p = isFull ? base : cropPixels(base, rect.x, rect.y, rect.w, rect.h);
		if (finalW !== p.width || finalH !== p.height) p = await resizeImage(p, finalW, finalH);
		return p;
	}

	const handles: Mode[] = $derived(ratioValue ? ['nw', 'ne', 'sw', 'se'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']);
</script>

<CanvasWorkspace
	id="resize"
	name="Crop, resize and rotate"
	loaded={!!(src && base)}
	{error}
	onfiles={open}
	onsample={sample}
	onsave={() => saver?.save()}
	saveTitle="Save the image with the settings in the side panel (Ctrl+S)"
	emptyTitle={loading ? 'Opening…' : 'Choose an image, drop it here, or paste one'}
	emptyHint="It is edited in this tab and never uploaded."
	bind:stageWidth
	bind:stageHeight
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={() => transform(8)} title="Rotate left">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 7.5a5 5 0 1 1 1.4 3.6M3.5 3.5v4h4" /></svg>
			<span class="sr">Rotate left</span>
		</button>
		<button type="button" class="ws-mb" onclick={() => transform(6)} title="Rotate right">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 7.5a5 5 0 1 0-1.4 3.6M12.5 3.5v4h-4" /></svg>
			<span class="sr">Rotate right</span>
		</button>
		<button type="button" class="ws-mb" onclick={() => transform(2)} title="Flip horizontally">Flip ↔</button>
		<button type="button" class="ws-mb" onclick={() => transform(4)} title="Flip vertically">Flip ↕</button>
		<button type="button" class="ws-mb" onclick={resetCrop} title="Put the frame back over the whole image">Reset</button>
	{/snippet}

	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Aspect</span>
		<Segmented label="Aspect ratio" size="sm" bind:value={ratio} options={ratios.map((r) => ({ value: r.id, label: r.label }))} />
	{/snippet}

	{#snippet stage()}
		{#if base}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="frame" onpointerdown={(e) => down(e, 'new')} onpointermove={move} onpointerup={up} onpointercancel={up}>
				<img bind:this={img} src={url} alt="Crop preview" draggable="false" style:width="{base.width * ds}px" style:height="{base.height * ds}px" />
				<div class="shade" style:clip-path="polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, {rect.x * ds}px {rect.y * ds}px, {rect.x * ds}px {(rect.y + rect.h) * ds}px, {(rect.x + rect.w) * ds}px {(rect.y + rect.h) * ds}px, {(rect.x + rect.w) * ds}px {rect.y * ds}px, {rect.x * ds}px {rect.y * ds}px)"></div>
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="box" style:left="{rect.x * ds}px" style:top="{rect.y * ds}px" style:width="{rect.w * ds}px" style:height="{rect.h * ds}px" onpointerdown={(e) => down(e, 'move')}>
					<span class="third v1"></span><span class="third v2"></span><span class="third h1"></span><span class="third h2"></span>
					{#each handles as h (h)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<span class="handle {h}" onpointerdown={(e) => down(e, h)}></span>
					{/each}
				</div>
			</div>
		{/if}
	{/snippet}

	{#snippet side()}
		{#if src && base}
			<section class="side-section" aria-labelledby="cr-crop">
				<h2 id="cr-crop">Crop</h2>
				<div class="grid2">
					{#each [['x', 'Left'], ['y', 'Top'], ['w', 'Width'], ['h', 'Height']] as [k, label] (k)}
						<label class="num-field">
							<span>{label}</span>
							<input id="cr-{k}" type="number" min="0" value={rect[k as keyof Rect]} onchange={(e) => setField(k as keyof Rect, Number(e.currentTarget.value))} disabled={!!ratioValue && (k === 'w' || k === 'h')} />
						</label>
					{/each}
				</div>
				<p class="hint">Drag the box or its handles, or drag on the image to start a new box.</p>
			</section>

			<section class="side-section" aria-labelledby="cr-size">
				<h2 id="cr-size">Resize</h2>
				<div class="grid2">
					<label class="num-field">
						<span>Width (px)</span>
						<input id="cr-ow" type="number" min="1" value={finalW} onchange={(e) => setOut('w', Number(e.currentTarget.value))} />
					</label>
					<label class="num-field">
						<span>Height (px)</span>
						<input id="cr-oh" type="number" min="1" value={finalH} onchange={(e) => setOut('h', Number(e.currentTarget.value))} />
					</label>
				</div>
				<label class="switch"><input type="checkbox" bind:checked={lock} /> Keep proportions</label>
				<div class="chips">
					{#each [0.25, 0.5, 0.75, 1, 2] as k (k)}
						<button type="button" class="chip" class:on={finalW === Math.round(rect.w * k)} onclick={() => scaleTo(k)}>{k * 100}%</button>
					{/each}
				</div>
				{#if finalW > rect.w}<p class="hint">Enlarging adds no detail; edges get softer.</p>{/if}
			</section>

			<section class="side-section" aria-labelledby="cr-save">
				<h2 id="cr-save">Save <span class="dim">{finalW} × {finalH}</span></h2>
				<SaveImage bind:this={saver} {src} name={file?.name ?? 'image'} suffix="edited" {render} />
			</section>
		{/if}
	{/snippet}

	{#snippet status()}
		{#if src && base}
			<span class="ws-file">{file?.name}</span>
			<span class="ws-counts">
				<span>{formatLabel[src.format]}</span>
				<span>Image {base.width} × {base.height}</span>
				<span>Crop {rect.w} × {rect.h}</span>
				<span>Out {finalW} × {finalH}</span>
				<span>{Math.round(ds * 100)}%</span>
			</span>
		{:else}
			<span>No image open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Rotating, flipping and cropping move whole pixels in JavaScript, so they lose nothing; saving as PNG or lossless
		WebP keeps that exactly. Resizing uses Lanczos in linear light, which keeps fine detail and avoids the dark halos
		that naive scaling leaves on transparent edges. The preview is made from the same pixels that get saved.
	</p>
	<p>Photos are shown upright from their EXIF orientation first, so the crop is always of what you see.</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.frame {
		position: relative;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
		display: inline-block;
		line-height: 0;
		touch-action: none;
		user-select: none;
		cursor: crosshair;
	}
	.shade {
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 0.5);
		pointer-events: none;
	}
	.box {
		position: absolute;
		box-shadow: 0 0 0 1px #fff, 0 0 0 2px rgb(0 0 0 / 0.5);
		cursor: move;
	}
	.third {
		position: absolute;
		background: rgb(255 255 255 / 0.35);
		pointer-events: none;
	}
	.v1,
	.v2 {
		top: 0;
		bottom: 0;
		width: 1px;
	}
	.v1 {
		left: 33.33%;
	}
	.v2 {
		left: 66.66%;
	}
	.h1,
	.h2 {
		left: 0;
		right: 0;
		height: 1px;
	}
	.h1 {
		top: 33.33%;
	}
	.h2 {
		top: 66.66%;
	}
	.handle {
		position: absolute;
		width: 14px;
		height: 14px;
		margin: -7px 0 0 -7px;
		border: 2px solid #fff;
		border-radius: 3px;
		background: rgb(0 0 0 / 0.55);
	}
	.nw { left: 0; top: 0; cursor: nwse-resize; }
	.n { left: 50%; top: 0; cursor: ns-resize; }
	.ne { left: 100%; top: 0; cursor: nesw-resize; }
	.e { left: 100%; top: 50%; cursor: ew-resize; }
	.se { left: 100%; top: 100%; cursor: nwse-resize; }
	.s { left: 50%; top: 100%; cursor: ns-resize; }
	.sw { left: 0; top: 100%; cursor: nesw-resize; }
	.w { left: 0; top: 50%; cursor: ew-resize; }
	.grid2 {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 10px 12px;
	}
	.frame img {
		display: block;
		max-width: none;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.num-field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.num-field input {
		width: 100%;
		min-width: 0;
		height: 32px;
		padding: 0 8px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
		font-family: var(--font-mono);
		font-size: 13px;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}
	.num-field input:focus {
		outline: none;
		border-color: var(--line-strong);
	}
	.num-field input:disabled {
		color: var(--faint);
		background: var(--well);
	}
	.hint {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
	.dim {
		margin-left: 6px;
		font-family: var(--font-mono);
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
		color: var(--faint);
	}
	.switch {
		font-size: 13.5px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		padding: 5px 10px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font: inherit;
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}
	.chip.on {
		border-color: var(--text);
		color: var(--text);
		font-weight: 600;
	}
</style>
