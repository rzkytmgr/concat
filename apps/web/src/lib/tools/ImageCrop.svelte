<script lang="ts">
	import { untrack } from 'svelte';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';
	import { sampleCanvas } from '#lib/image/sample.js';

	type Rect = { x: number; y: number; w: number; h: number };
	type Handle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

	let bitmap = $state<ImageBitmap | null>(null);
	let name = $state('image');
	let error = $state('');
	let rotation = $state(0);
	let flipH = $state(false);
	let flipV = $state(false);
	let aspect = $state('free');
	let rect = $state<Rect>({ x: 0, y: 0, w: 0, h: 0 });
	let format = $state<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
	let quality = $state(90);
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let preview = $state('');
	let saving = $state(false);
	let source: HTMLCanvasElement | null = null;
	let lastSize = $state(0);

	const RATIOS: { value: string; label: string; r: number | null }[] = [
		{ value: 'free', label: 'Free', r: null },
		{ value: 'orig', label: 'Original', r: null },
		{ value: '1:1', label: '1:1', r: 1 },
		{ value: '4:3', label: '4:3', r: 4 / 3 },
		{ value: '3:2', label: '3:2', r: 3 / 2 },
		{ value: '16:9', label: '16:9', r: 16 / 9 },
		{ value: '4:5', label: '4:5', r: 4 / 5 },
		{ value: '9:16', label: '9:16', r: 9 / 16 }
	];

	const W = $derived(bitmap ? (rotation % 180 ? bitmap.height : bitmap.width) : 0);
	const H = $derived(bitmap ? (rotation % 180 ? bitmap.width : bitmap.height) : 0);
	const ratio = $derived(aspect === 'orig' ? W / H : (RATIOS.find((r) => r.value === aspect)?.r ?? null));
	// The image fits the stage; it is never shown larger than its real size.
	const scale = $derived(W && H && stageWidth && stageHeight ? Math.min(1, stageWidth / W, stageHeight / H) : 1);

	function use(bmp: ImageBitmap, fileName: string, type: string) {
		bitmap?.close();
		bitmap = bmp;
		name = fileName.replace(/\.[^.]+$/, '') || 'image';
		rotation = 0;
		flipH = false;
		flipV = false;
		lastSize = 0;
		if (type === 'image/jpeg') format = 'image/jpeg';
		else if (type === 'image/webp') format = 'image/webp';
		else format = 'image/png';
	}

	async function open(files: File[]) {
		const f = files[0];
		if (!f) return;
		error = '';
		try {
			use(await createImageBitmap(f), f.name, f.type);
		} catch {
			error = 'This file couldn’t be opened as an image. Try PNG, JPEG, WebP, GIF, AVIF or BMP.';
		}
	}

	async function sample() {
		error = '';
		use(await createImageBitmap(sampleCanvas()), 'landscape.png', 'image/png');
	}

	const ext = $derived(format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp');

	$effect(() => {
		if (!bitmap) return;
		const c = document.createElement('canvas');
		c.width = W;
		c.height = H;
		const ctx = c.getContext('2d')!;
		ctx.translate(W / 2, H / 2);
		ctx.rotate((rotation * Math.PI) / 180);
		ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
		ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
		source = c;
		c.toBlob((b) => {
			if (!b) return;
			if (preview) URL.revokeObjectURL(preview);
			preview = URL.createObjectURL(b);
		});
	});

	$effect(() => {
		const r = ratio;
		void W;
		void H;
		if (bitmap) untrack(() => fit(r));
	});

	function fit(r: number | null) {
		if (!W || !H) return;
		if (!r) {
			rect = { x: 0, y: 0, w: W, h: H };
			return;
		}
		let w = W;
		let h = w / r;
		if (h > H) {
			h = H;
			w = h * r;
		}
		rect = { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w: Math.round(w), h: Math.round(h) };
	}

	function start(e: PointerEvent, mode: Handle) {
		e.preventDefault();
		e.stopPropagation();
		const el = e.currentTarget as HTMLElement;
		el.setPointerCapture(e.pointerId);
		const sx = e.clientX;
		const sy = e.clientY;
		const r0 = { ...rect };
		const move = (ev: PointerEvent) => {
			const dx = (ev.clientX - sx) / scale;
			const dy = (ev.clientY - sy) / scale;
			const next = resize(r0, mode, dx, dy);
			if (next) rect = next;
		};
		const up = () => {
			el.removeEventListener('pointermove', move);
			el.removeEventListener('pointerup', up);
			el.removeEventListener('pointercancel', up);
		};
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', up);
	}

	function resize(r: Rect, mode: Handle, dx: number, dy: number): Rect | null {
		if (mode === 'move') {
			return { ...r, x: Math.round(Math.min(W - r.w, Math.max(0, r.x + dx))), y: Math.round(Math.min(H - r.h, Math.max(0, r.y + dy))) };
		}
		let l = r.x;
		let t = r.y;
		let rr = r.x + r.w;
		let b = r.y + r.h;
		if (mode.includes('w')) l += dx;
		if (mode.includes('e')) rr += dx;
		if (mode.includes('n')) t += dy;
		if (mode.includes('s')) b += dy;
		if (ratio) {
			let w = rr - l;
			let h = b - t;
			if (mode === 'n' || mode === 's') {
				w = h * ratio;
				const cx = r.x + r.w / 2;
				l = cx - w / 2;
				rr = cx + w / 2;
			} else if (mode === 'e' || mode === 'w') {
				h = w / ratio;
				const cy = r.y + r.h / 2;
				t = cy - h / 2;
				b = cy + h / 2;
			} else {
				h = w / ratio;
				if (mode.includes('n')) t = b - h;
				else b = t + h;
			}
		}
		const min = 8;
		if (rr - l < min || b - t < min) return null;
		if (l < -0.5 || t < -0.5 || rr > W + 0.5 || b > H + 0.5) {
			if (ratio) return null;
			l = Math.max(0, l);
			t = Math.max(0, t);
			rr = Math.min(W, rr);
			b = Math.min(H, b);
		}
		return { x: Math.round(l), y: Math.round(t), w: Math.round(rr - l), h: Math.round(b - t) };
	}

	function nudge(e: KeyboardEvent) {
		const step = e.shiftKey ? 10 : 1;
		const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
		const m = d[e.key];
		if (!m) return;
		e.preventDefault();
		const next = resize(rect, 'move', m[0], m[1]);
		if (next) rect = next;
	}

	function setField(k: keyof Rect, v: number) {
		if (!Number.isFinite(v)) return;
		const r = { ...rect, [k]: Math.round(v) };
		if (ratio && k === 'w') r.h = Math.round(r.w / ratio);
		if (ratio && k === 'h') r.w = Math.round(r.h * ratio);
		r.w = Math.max(1, Math.min(r.w, W));
		r.h = Math.max(1, Math.min(r.h, H));
		r.x = Math.max(0, Math.min(r.x, W - r.w));
		r.y = Math.max(0, Math.min(r.y, H - r.h));
		rect = r;
	}

	async function save() {
		if (!source) return;
		saving = true;
		try {
			const c = document.createElement('canvas');
			c.width = rect.w;
			c.height = rect.h;
			const ctx = c.getContext('2d')!;
			if (format === 'image/jpeg') {
				ctx.fillStyle = '#fff';
				ctx.fillRect(0, 0, c.width, c.height);
			}
			ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
			const blob = await new Promise<Blob | null>((res) => c.toBlob(res, format, quality / 100));
			if (!blob) throw new Error('The browser couldn’t encode the image.');
			lastSize = blob.size;
			download(`${name}-cropped.${format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp'}`, blob);
		} catch (e) {
			error = (e as Error).message;
		} finally {
			saving = false;
		}
	}

	const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
</script>

<CanvasWorkspace
	id="crop"
	accept="image/*"
	name="Crop image"
	loaded={!!bitmap}
	{error}
	onfiles={open}
	onsample={sample}
	onsave={save}
	saveDisabled={saving}
	saveTitle="Download the cropped image (Ctrl+S)"
	emptyTitle="Choose an image, drop it here, or paste one"
	emptyHint="It is cropped in this tab and never uploaded."
	bind:stageWidth
	bind:stageHeight
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={() => (rotation = (rotation + 270) % 360)} title="Rotate left">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 7.5a5 5 0 1 1 1.4 3.6M3.5 3.5v4h4" /></svg>
			<span class="sr">Rotate left</span>
		</button>
		<button type="button" class="ws-mb" onclick={() => (rotation = (rotation + 90) % 360)} title="Rotate right">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 7.5a5 5 0 1 0-1.4 3.6M12.5 3.5v4h-4" /></svg>
			<span class="sr">Rotate right</span>
		</button>
		<button type="button" class="ws-mb" class:on={flipH} onclick={() => (flipH = !flipH)} aria-pressed={flipH} title="Flip horizontally">Flip ↔</button>
		<button type="button" class="ws-mb" class:on={flipV} onclick={() => (flipV = !flipV)} aria-pressed={flipV} title="Flip vertically">Flip ↕</button>
		<button type="button" class="ws-mb" onclick={() => fit(ratio)} title="Put the frame back over the whole image">Reset</button>
	{/snippet}

	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Aspect</span>
		<Segmented label="Aspect ratio" size="sm" bind:value={aspect} options={RATIOS.map((r) => ({ value: r.value, label: r.label }))} />
	{/snippet}

	{#snippet stage()}
		{#if preview}
			<div class="canvas" style:width="{W * scale}px" style:height="{H * scale}px">
				<img src={preview} alt="" draggable="false" />
				<div class="shade" aria-hidden="true">
					<span style:left="{rect.x * scale}px" style:top="{rect.y * scale}px" style:width="{rect.w * scale}px" style:height="{rect.h * scale}px"></span>
				</div>
				<div
					class="crop"
					role="slider"
					tabindex="0"
					aria-label="Crop area, use arrow keys to move"
					aria-valuenow={rect.x}
					style:left="{rect.x * scale}px"
					style:top="{rect.y * scale}px"
					style:width="{rect.w * scale}px"
					style:height="{rect.h * scale}px"
					onpointerdown={(e) => start(e, 'move')}
					onkeydown={nudge}
				>
					<span class="thirds"></span>
					{#each HANDLES as h (h)}
						<span class="h {h}" onpointerdown={(e) => start(e, h)} role="presentation"></span>
					{/each}
				</div>
			</div>
		{/if}
	{/snippet}

	{#snippet side()}
		<section class="side-section">
			<h2>Crop area</h2>
			<div class="nums">
				{#each [['x', 'X'], ['y', 'Y'], ['w', 'Width'], ['h', 'Height']] as [k, label] (k)}
					<label class="num-field">
						<span>{label}</span>
						<input id="crop-{k}" type="number" min="0" value={rect[k as keyof Rect]} onchange={(e) => setField(k as keyof Rect, Number(e.currentTarget.value))} />
					</label>
				{/each}
			</div>
			<p class="hint">Pixels of the full-size image. Arrow keys move the frame, Shift moves it by 10.</p>
		</section>
		<section class="side-section">
			<h2>Save as</h2>
			<Segmented
				label="Save as"
				size="sm"
				bind:value={format}
				options={[
					{ value: 'image/png', label: 'PNG' },
					{ value: 'image/jpeg', label: 'JPEG' },
					{ value: 'image/webp', label: 'WebP' }
				]}
			/>
			{#if format !== 'image/png'}
				<label class="q">
					<span>Quality <span class="val">{quality}</span></span>
					<input id="crop-q" type="range" min="40" max="100" bind:value={quality} />
				</label>
			{/if}
			<button type="button" class="btn primary dl" onclick={save} disabled={saving}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Download {rect.w} × {rect.h}
			</button>
			<p class="hint">{name}-cropped.{ext}{lastSize ? ` · last file ${formatBytes(lastSize)}` : ''}</p>
		</section>
	{/snippet}

	{#snippet status()}
		{#if bitmap}
			<span class="ws-file">{name}</span>
			<span class="ws-counts">
				<span>Image {W} × {H}</span>
				<span>Crop {rect.w} × {rect.h}</span>
				<span>{Math.round(scale * 100)}%</span>
			</span>
		{:else}
			<span>No image open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Drag inside the frame to move it and drag the corners or edges to resize. With the frame focused, the arrow keys move it
		by one pixel (ten with Shift). The numbers are in pixels of the full-size image, so the result is exact even though
		the preview is scaled down.
	</p>
	<p>
		Photos are turned the right way up from their EXIF orientation before cropping. Saving re-encodes the image in this
		tab, which removes EXIF data such as the camera and GPS location. JPEG has no transparency, so transparent areas
		become white.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.on {
		background: var(--hover-soft);
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.canvas {
		position: relative;
		user-select: none;
	}
	.shade {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.shade span {
		position: absolute;
		box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.5);
	}
	.canvas img {
		display: block;
		width: 100%;
		height: 100%;
	}
	.crop {
		position: absolute;
		outline: 1px solid #fff;
		cursor: move;
		touch-action: none;
	}
	.crop:focus-visible {
		outline: 2px solid var(--accent);
	}
	.thirds {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			linear-gradient(90deg, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.45) 0 calc(33.33% + 0.5px), transparent 0 calc(66.66% - 0.5px), rgb(255 255 255 / 0.45) 0 calc(66.66% + 0.5px), transparent 0),
			linear-gradient(180deg, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.45) 0 calc(33.33% + 0.5px), transparent 0 calc(66.66% - 0.5px), rgb(255 255 255 / 0.45) 0 calc(66.66% + 0.5px), transparent 0);
	}
	.h {
		position: absolute;
		width: 14px;
		height: 14px;
		margin: -7px 0 0 -7px;
		border: 2px solid #fff;
		border-radius: 3px;
		background: rgb(0 0 0 / 0.35);
		touch-action: none;
	}
	.h.nw { left: 0; top: 0; cursor: nwse-resize; }
	.h.n { left: 50%; top: 0; cursor: ns-resize; }
	.h.ne { left: 100%; top: 0; cursor: nesw-resize; }
	.h.e { left: 100%; top: 50%; cursor: ew-resize; }
	.h.se { left: 100%; top: 100%; cursor: nwse-resize; }
	.h.s { left: 50%; top: 100%; cursor: ns-resize; }
	.h.sw { left: 0; top: 100%; cursor: nesw-resize; }
	.h.w { left: 0; top: 50%; cursor: ew-resize; }
	.canvas {
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.nums {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 10px 12px;
	}
	.num-field,
	.q {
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
	.q input {
		accent-color: var(--accent);
	}
	.val {
		margin-left: 4px;
		color: var(--faint);
	}
	.hint {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
		overflow-wrap: anywhere;
	}
	.dl {
		justify-content: center;
		width: 100%;
		height: 38px;
	}
</style>
