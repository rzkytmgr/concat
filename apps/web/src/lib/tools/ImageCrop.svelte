<script lang="ts">
	import { untrack } from 'svelte';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';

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
	let boxWidth = $state(0);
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
	const scale = $derived(W && boxWidth ? Math.min(1, boxWidth / W, 560 / H) : 1);

	async function open(files: PickedFile[]) {
		const f = files[0]?.file;
		if (!f) return;
		error = '';
		try {
			const bmp = await createImageBitmap(f);
			bitmap?.close();
			bitmap = bmp;
			name = f.name.replace(/\.[^.]+$/, '') || 'image';
			rotation = 0;
			flipH = false;
			flipV = false;
			if (f.type === 'image/jpeg') format = 'image/jpeg';
			else if (f.type === 'image/webp') format = 'image/webp';
			else format = 'image/png';
		} catch {
			error = 'This file couldn’t be opened as an image. Try PNG, JPEG, WebP, GIF, AVIF or BMP.';
		}
	}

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

<FileDrop accept="image/*" onfiles={open} compact={!!bitmap} title={bitmap ? 'Open another image' : 'Choose an image, drop it here, or paste'} hint="The image is cropped in this tab and never uploaded." />

{#if error}
	<p class="notice is-error top" role="alert">{error}</p>
{/if}

{#if bitmap}
	<div class="toolbar-row">
		<Segmented label="Aspect ratio" size="sm" bind:value={aspect} options={RATIOS.map((r) => ({ value: r.value, label: r.label }))} />
		<div class="tbtns">
			<button type="button" class="btn quiet" onclick={() => (rotation = (rotation + 270) % 360)} title="Rotate left" aria-label="Rotate left">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 7.5a5 5 0 1 1 1.4 3.6M3.5 3.5v4h4" /></svg>
			</button>
			<button type="button" class="btn quiet" onclick={() => (rotation = (rotation + 90) % 360)} title="Rotate right" aria-label="Rotate right">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 7.5a5 5 0 1 0-1.4 3.6M12.5 3.5v4h-4" /></svg>
			</button>
			<button type="button" class="btn quiet" class:on={flipH} onclick={() => (flipH = !flipH)} aria-pressed={flipH}>Flip ↔</button>
			<button type="button" class="btn quiet" class:on={flipV} onclick={() => (flipV = !flipV)} aria-pressed={flipV}>Flip ↕</button>
			<button type="button" class="btn quiet" onclick={() => fit(ratio)}>Reset crop</button>
		</div>
	</div>

	<div class="stage" bind:clientWidth={boxWidth}>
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
	</div>

	<section class="card out">
		<div class="body">
			<div class="nums">
				{#each [['x', 'X'], ['y', 'Y'], ['w', 'Width'], ['h', 'Height']] as [k, label] (k)}
					<div class="field">
						<label class="field-label" for="crop-{k}">{label}</label>
						<input id="crop-{k}" class="input num" type="number" min="0" value={rect[k as keyof Rect]} onchange={(e) => setField(k as keyof Rect, Number(e.currentTarget.value))} />
					</div>
				{/each}
			</div>
			<div class="save">
				<div class="field">
					<span class="field-label">Save as</span>
					<Segmented
						label="Save as"
						bind:value={format}
						options={[
							{ value: 'image/png', label: 'PNG' },
							{ value: 'image/jpeg', label: 'JPEG' },
							{ value: 'image/webp', label: 'WebP' }
						]}
					/>
				</div>
				{#if format !== 'image/png'}
					<div class="field q">
						<label class="field-label" for="crop-q">Quality <span class="val">{quality}</span></label>
						<input id="crop-q" type="range" min="40" max="100" bind:value={quality} />
					</div>
				{/if}
				<button type="button" class="btn primary" onclick={save} disabled={saving}>
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
					Download {rect.w} × {rect.h}
				</button>
				{#if lastSize}<span class="hint">Last file: {formatBytes(lastSize)}</span>{/if}
			</div>
		</div>
	</section>
{/if}

<div class="notes">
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
</div>

<style>
	.top {
		margin-top: 16px;
	}
	.toolbar-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin: 20px 0 14px;
	}
	.tbtns {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.tbtns .on {
		border-color: var(--text);
	}
	.stage {
		display: flex;
		justify-content: center;
		padding: 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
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
	.out {
		margin-top: 20px;
	}
	.body {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 18px 32px;
		padding: 20px 24px;
	}
	.nums {
		display: flex;
		gap: 12px;
	}
	.num {
		width: 96px;
		font-variant-numeric: tabular-nums;
	}
	.save {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 14px 20px;
	}
	.q input {
		width: 140px;
		accent-color: var(--accent);
	}
	.val {
		margin-left: 6px;
		font-weight: 400;
		color: var(--faint);
	}
	.btn.primary {
		height: 40px;
	}
</style>
