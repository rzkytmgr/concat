<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { composite, crop, drawStrokes, encodePng, formatLabel, inkBounds, knockOutWhite, parseColor, type Pixels, type Stroke } from '@concat/core';
	import ColorField from '#lib/components/ColorField.svelte';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import SaveImage from '#lib/components/SaveImage.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { resizeImage } from '#lib/image/client.js';
	import { copyPixels, loadSource, previewUrl, renderText } from '#lib/image/source.js';
	import { canvasFile, sampleDocumentCanvas } from '#lib/image/sample.js';
	import type { Decoded } from '#lib/image/types.js';

	let file = $state<File | null>(null);
	let src = $state.raw<Decoded | null>(null);
	let url = $state('');
	let error = $state('');
	let loading = $state(false);
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let saver: SaveImage | undefined = $state();
	let sigPicker: HTMLInputElement | undefined = $state();
	let uploadName = $state('');

	let kind = $state<'draw' | 'type' | 'upload'>('draw');
	let color = $state('#1b2a6b');
	let pen = $state(3);
	let strokes = $state<Stroke[]>([]);
	let name = $state('');
	let font = $state('"Segoe Script", "Brush Script MT", "Apple Chancery", cursive');
	let upload = $state.raw<Pixels | null>(null);
	let knockOut = $state(true);

	let pos = $state({ x: 0, y: 0 });
	let widthPct = $state(25);

	const fonts = [
		{ value: '"Segoe Script", "Brush Script MT", "Apple Chancery", cursive', label: 'Handwriting' },
		{ value: '"Brush Script MT", "Snell Roundhand", cursive', label: 'Brush' },
		{ value: 'Georgia, serif', label: 'Serif italic' }
	];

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
			pos = { x: Math.round(s.width * 0.6), y: Math.round(s.height * 0.75) };
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		loading = false;
	}

	async function sample() {
		await open([await canvasFile(sampleDocumentCanvas(), 'agreement.png')]);
		// Just above the sample's signature line (x 540–910, y 1080).
		if (src) pos = { x: 580, y: 1020 };
	}

	async function openSignature(files: File[]) {
		if (!files[0]) return;
		try {
			const d = await loadSource(files[0]);
			upload = { width: d.width, height: d.height, data: d.data };
			uploadName = files[0].name;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	let pad: SVGSVGElement | undefined = $state();
	let drawing: Stroke | null = null;

	function padPoint(e: PointerEvent): [number, number] {
		const r = pad!.getBoundingClientRect();
		return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 200];
	}
	function padDown(e: PointerEvent) {
		e.preventDefault();
		pad!.setPointerCapture(e.pointerId);
		drawing = { points: [padPoint(e)], width: pen };
		strokes.push(drawing);
	}
	function padMove(e: PointerEvent) {
		if (!drawing) return;
		const s = strokes[strokes.length - 1];
		for (const ce of e.getCoalescedEvents?.() ?? [e]) s.points.push(padPoint(ce));
	}
	const padUp = () => (drawing = null);
	const pathOf = (s: Stroke) => (s.points.length === 1 ? `M${s.points[0][0]},${s.points[0][1]}l0.01,0` : 'M' + s.points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join('L'));

	const rgb = (c: string): [number, number, number] => {
		try {
			const x = parseColor(c);
			return [Math.round(x.r * 255), Math.round(x.g * 255), Math.round(x.b * 255)];
		} catch {
			return [0, 0, 0];
		}
	};

	async function signatureAt(targetW: number): Promise<Pixels | null> {
		if (kind === 'draw') {
			if (!strokes.length) return null;
			const all = strokes.flatMap((s) => s.points.map((p) => [p[0], p[1], s.width / 2]));
			const minX = Math.min(...all.map((p) => p[0] - p[2]));
			const maxX = Math.max(...all.map((p) => p[0] + p[2]));
			const minY = Math.min(...all.map((p) => p[1] - p[2]));
			const maxY = Math.max(...all.map((p) => p[1] + p[2]));
			const k = targetW / Math.max(1, maxX - minX);
			const scaled = strokes.map((s) => ({ width: s.width * k, points: s.points.map(([x, y]) => [(x - minX) * k, (y - minY) * k] as [number, number]) }));
			return drawStrokes(Math.max(1, Math.round(targetW)), Math.max(1, Math.round((maxY - minY) * k)), scaled, rgb(color));
		}
		if (kind === 'type') {
			if (!name.trim()) return null;
			const style = { text: name, family: font, bold: false, italic: font.startsWith('Georgia'), color, rotate: 0 };
			const probe = renderText({ ...style, size: 100 });
			const b = inkBounds(probe);
			if (!b) return null;
			const t = renderText({ ...style, size: (100 * targetW) / b.w });
			const tb = inkBounds(t);
			return tb ? crop(t, tb.x, tb.y, tb.w, tb.h) : null;
		}
		if (!upload) return null;
		const clean = knockOut ? knockOutWhite(upload) : upload;
		const b = inkBounds(clean);
		if (!b) return null;
		const c = crop(clean, b.x, b.y, b.w, b.h);
		const h = Math.max(1, Math.round((targetW * c.height) / c.width));
		return resizeImage(c, Math.max(1, Math.round(targetW)), h);
	}

	let sig = $state.raw<Pixels | null>(null);
	let sigUrl = $state('');
	let seq = 0;
	$effect(() => {
		if (!src) return;
		const deps = [kind, color, name, font, upload, knockOut, widthPct, JSON.stringify(strokes)];
		void deps;
		const targetW = (src.width * widthPct) / 100;
		const job = ++seq;
		const t = setTimeout(async () => {
			const s = await signatureAt(targetW).catch((e) => ((error = String(e)), null));
			if (job !== seq) return;
			sig = s;
			if (sigUrl) URL.revokeObjectURL(sigUrl);
			sigUrl = s ? URL.createObjectURL(new Blob([encodePng(s, 1)], { type: 'image/png' })) : '';
		}, 150);
		return () => clearTimeout(t);
	});

	// Screen pixels per image pixel: the page fits the stage and is never shown larger than it is.
	const ds = $derived(src && stageWidth && stageHeight ? Math.min(1, stageWidth / src.width, stageHeight / src.height) : 1);
	let dragFrom: { x: number; y: number; px: number; py: number } | null = null;
	function sigDown(e: PointerEvent) {
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		dragFrom = { x: pos.x, y: pos.y, px: e.clientX, py: e.clientY };
	}
	function sigMove(e: PointerEvent) {
		if (!dragFrom || !src) return;
		const w = sig?.width ?? 0;
		const h = sig?.height ?? 0;
		pos = {
			x: Math.round(Math.min(src.width - w, Math.max(0, dragFrom.x + (e.clientX - dragFrom.px) / ds))),
			y: Math.round(Math.min(src.height - h, Math.max(0, dragFrom.y + (e.clientY - dragFrom.py) / ds)))
		};
	}
	function sigKey(e: KeyboardEvent) {
		const step = e.shiftKey ? 20 : 2;
		const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
		if (!d || !src) return;
		e.preventDefault();
		pos = { x: Math.max(0, pos.x + d[0]), y: Math.max(0, pos.y + d[1]) };
	}

	async function render(): Promise<Pixels> {
		if (!src) throw new Error('Open a document first.');
		const s = sig ?? (await signatureAt((src.width * widthPct) / 100));
		if (!s) throw new Error('Draw, type or upload a signature first.');
		return composite(copyPixels(src), s, pos.x, pos.y, 1);
	}
</script>

<CanvasWorkspace
	id="sign"
	name="Add a signature"
	loaded={!!src}
	{error}
	onfiles={open}
	onsample={sample}
	onsave={() => saver?.save()}
	saveDisabled={!sig}
	saveTitle={sig ? 'Save the signed image (Ctrl+S)' : 'Draw, type or upload a signature first'}
	emptyTitle={loading ? 'Opening…' : 'Choose the document or photo to sign'}
	emptyHint="Drop it here or paste it. It is signed in this tab and never uploaded."
	sideWidth={340}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet stage()}
		{#if src}
			<div class="frame">
				<img src={url} alt="The document being signed" draggable="false" style:width="{src.width * ds}px" style:height="{src.height * ds}px" />
				{#if sigUrl && sig}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
					<img
						class="sig"
						src={sigUrl}
						alt="Your signature. Drag it, or use the arrow keys, to move it."
						tabindex="0"
						draggable="false"
						style:left="{pos.x * ds}px"
						style:top="{pos.y * ds}px"
						style:width="{sig.width * ds}px"
						onpointerdown={sigDown}
						onpointermove={sigMove}
						onpointerup={() => (dragFrom = null)}
						onkeydown={sigKey}
					/>
				{/if}
			</div>
		{/if}
	{/snippet}

	{#snippet side()}
		{#if src}
			<section class="side-section" aria-labelledby="sg-sig">
				<div class="sec-head">
					<h2 id="sg-sig">Signature</h2>
					<Segmented label="How" size="sm" bind:value={kind} options={[{ value: 'draw', label: 'Draw' }, { value: 'type', label: 'Type' }, { value: 'upload', label: 'Image' }]} />
				</div>
				{#if kind === 'draw'}
					<svg
						bind:this={pad}
						class="pad"
						viewBox="0 0 600 200"
						role="img"
						aria-label="Signature pad: draw with a mouse, finger or pen"
						onpointerdown={padDown}
						onpointermove={padMove}
						onpointerup={padUp}
						onpointercancel={padUp}
					>
						<line x1="30" y1="160" x2="570" y2="160" class="baseline" />
						{#each strokes as s, i (i)}
							<path d={pathOf(s)} stroke={color} stroke-width={s.width} />
						{/each}
					</svg>
					<div class="pad-row">
						<button type="button" class="ws-link" onclick={() => strokes.pop()} disabled={!strokes.length}>Undo</button>
						<button type="button" class="ws-link" onclick={() => (strokes = [])} disabled={!strokes.length}>Clear</button>
						<label class="pen">Pen <input type="range" min="1" max="10" step="0.5" bind:value={pen} aria-label="Pen width" /></label>
					</div>
				{:else if kind === 'type'}
					<label class="side-field">
						<span>Your name</span>
						<input id="sg-name" class="input" bind:value={name} placeholder="Jane Doe" autocomplete="name" />
					</label>
					<div class="side-field">
						<span>Style</span>
						<Dropdown id="sg-font" variant="field" label="Style" bind:value={font} options={fonts} />
					</div>
				{:else}
					<button type="button" class="btn pick" onclick={() => sigPicker?.click()}>
						{upload ? 'Choose another signature image' : 'Choose a photo or scan of your signature'}
					</button>
					<input bind:this={sigPicker} type="file" accept="image/*,.heic,.heif,.avif,.bmp" hidden onchange={(e) => (openSignature(Array.from(e.currentTarget.files ?? [])), (e.currentTarget.value = ''))} />
					{#if uploadName}<p class="hint">{uploadName}</p>{/if}
					<label class="switch"><input type="checkbox" bind:checked={knockOut} /> Make white paper transparent</label>
				{/if}
				{#if kind !== 'upload'}
					<ColorField id="sg-color" label="Ink colour" bind:value={color} />
				{/if}
				<label class="side-field">
					<span>Size <output>{widthPct}% of the page width</output></span>
					<input id="sg-w" type="range" min="5" max="80" bind:value={widthPct} />
				</label>
				<p class="hint">Drag the signature into place on the page. Arrow keys nudge it; hold Shift for bigger steps.</p>
			</section>

			<section class="side-section" aria-labelledby="sg-save">
				<h2 id="sg-save">Save</h2>
				<SaveImage bind:this={saver} {src} name={file?.name ?? 'document'} suffix="signed" {render} disabled={!sig} label="Save signed image" />
			</section>
		{/if}
	{/snippet}

	{#snippet status()}
		{#if src}
			<span class="ws-file">{file?.name}</span>
			<span class="ws-counts">
				<span>{formatLabel[src.format]}</span>
				<span>Page {src.width} × {src.height}</span>
				{#if sig}<span>Signature {sig.width} × {sig.height} at {pos.x}, {pos.y}</span>{/if}
				<span>{Math.round(ds * 100)}%</span>
			</span>
			{#if !sig}<span class="ws-note">No signature yet</span>{/if}
		{:else}
			<span>No document open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		A drawn signature is kept as pen strokes and drawn at the exact size it ends up on the page, in JavaScript, so it
		stays sharp at any size. The document is decoded by a WebAssembly codec and the signature is blended onto it pixel
		by pixel; the browser canvas is only used to draw the letters of a typed name. Nothing is stored: close the tab and
		the signature is gone.
	</p>
	<p>
		This puts a picture of a signature on an image. It isn’t a cryptographic (digital) signature, and it doesn’t prove
		who signed or that the document wasn’t changed afterwards.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.frame {
		position: relative;
		display: inline-block;
		line-height: 0;
		user-select: none;
	}
	.frame {
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.frame > img:first-child {
		display: block;
		max-width: none;
		box-shadow: 0 0 0 1px var(--line);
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
	.pad-row {
		display: flex;
		align-items: center;
		gap: 4px;
		font-size: 13px;
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field input[type='range'] {
		width: 100%;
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
	.sig {
		position: absolute;
		max-width: none;
		cursor: grab;
		touch-action: none;
		outline: 1px dashed rgb(0 0 0 / 0.35);
		outline-offset: 2px;
	}
	.sig:focus-visible {
		outline: 2px solid var(--accent);
	}
	.pad {
		width: 100%;
		aspect-ratio: 3 / 1;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: #fff;
		touch-action: none;
		cursor: crosshair;
	}
	.pad path {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.baseline {
		stroke: #d8d8d8;
		stroke-width: 1;
		stroke-dasharray: 6 6;
	}
	.pen {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
		font-size: 13px;
		color: var(--muted);
	}
	output {
		margin-left: 6px;
		color: var(--text);
	}
	input[type='range'] {
		accent-color: var(--accent);
	}
</style>
