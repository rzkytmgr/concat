<script lang="ts">
	import { composite, decodeDib, encodePng, formatLabel, pngSize, readIco, sniff, writeIco, type IcoEntry, type Pixels } from '@concat/core';
	import { zipSync } from 'fflate';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { encodeImage, formatBytes, readFile, resizeImage, baseName } from '#lib/image/client.js';
	import { loadSource } from '#lib/image/source.js';
	import { canvasFile } from '#lib/image/sample.js';
	import type { Decoded } from '#lib/image/types.js';

	let mode = $state<'make' | 'open'>('make');
	let error = $state('');

	const allSizes = [16, 24, 32, 48, 64, 128, 256];
	let srcFile = $state<File | null>(null);
	let srcBytes = $state.raw<Uint8Array | null>(null);
	let src = $state.raw<Decoded | null>(null);
	let sizes = $state<number[]>([16, 32, 48, 256]);
	let fit = $state<'pad' | 'crop'>('pad');
	let made = $state<{ size: number; png: Uint8Array<ArrayBuffer>; url: string; asIs: boolean }[]>([]);
	let busy = $state(false);

	async function openSource(files: File[]) {
		if (!files[0]) return;
		error = '';
		try {
			const bytes = await readFile(files[0]);
			src = await loadSource(files[0]);
			srcBytes = bytes;
			srcFile = files[0];
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	function square(p: Pixels): Pixels {
		if (p.width === p.height) return p;
		const s = fit === 'pad' ? Math.max(p.width, p.height) : Math.min(p.width, p.height);
		const out: Pixels = { width: s, height: s, data: new Uint8ClampedArray(s * s * 4) };
		return composite(out, p, (s - p.width) / 2, (s - p.height) / 2);
	}

	$effect(() => {
		if (!src) return;
		const wanted = [...sizes].sort((a, b) => a - b);
		void fit;
		const source = src;
		const bytes = srcBytes;
		let cancelled = false;
		(async () => {
			busy = true;
			const sq = square({ width: source.width, height: source.height, data: source.data });
			const out: typeof made = [];
			for (const size of wanted) {
				let png: Uint8Array<ArrayBuffer>;
				let asIs = false;
				if (bytes && sniff(bytes) === 'png' && source.width === size && source.height === size && pngSize(bytes).width === size) {
					png = new Uint8Array(bytes);
					asIs = true;
				} else {
					const px = sq.width === size ? sq : await resizeImage(sq, size, size);
					png = (await encodeImage(px, { format: 'png', quality: 100, lossless: true, fullChroma: true, effort: 3 })).bytes;
				}
				out.push({ size, png, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })), asIs });
			}
			if (cancelled) return out.forEach((o) => URL.revokeObjectURL(o.url));
			made.forEach((o) => URL.revokeObjectURL(o.url));
			made = out;
			busy = false;
		})().catch((e) => ((error = String(e)), (busy = false)));
		return () => (cancelled = true);
	});

	const ico = $derived(made.length ? writeIco(made.map((m) => ({ width: m.size, height: m.size, data: m.png }))) : null);
	const snippet = '<link rel="icon" href="/favicon.ico" sizes="any">';

	let icoName = $state('');
	let entries = $state<{ e: IcoEntry; png: Uint8Array<ArrayBuffer>; url: string }[]>([]);

	async function openIco(files: File[]) {
		if (!files[0]) return;
		error = '';
		try {
			const bytes = await readFile(files[0]);
			const list = readIco(bytes);
			const out: typeof entries = [];
			for (const e of list) {
				const png = e.format === 'png' ? new Uint8Array(e.data) : encodePng(decodeDib(e.data, 0, { ico: true }), 9);
				out.push({ e, png, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })) });
			}
			entries.forEach((x) => URL.revokeObjectURL(x.url));
			entries = out;
			icoName = files[0].name;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
	const entryName = (x: (typeof entries)[number], i: number) => `${baseName(icoName)}-${x.e.width}x${x.e.height}${entries.filter((y) => y.e.width === x.e.width).length > 1 ? `-${i + 1}` : ''}.png`;
	function zipEntries() {
		const files: Record<string, Uint8Array> = {};
		entries.forEach((x, i) => (files[entryName(x, i)] = x.png));
		download(`${baseName(icoName)}-png.zip`, new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }));
	}

	// A simple 512 px app icon, so the tool can be tried without a file at hand.
	async function sample() {
		const c = document.createElement('canvas');
		c.width = c.height = 512;
		const x = c.getContext('2d')!;
		x.fillStyle = '#1d1d1f';
		x.beginPath();
		x.roundRect(32, 32, 448, 448, 104);
		x.fill();
		x.fillStyle = '#f6b35c';
		x.beginPath();
		x.arc(256, 220, 92, 0, Math.PI * 2);
		x.fill();
		x.fillStyle = '#9cc4e4';
		x.fillRect(120, 340, 272, 36);
		openSource([await canvasFile(c, 'app-icon.png')]);
	}

	function save() {
		if (mode === 'make') {
			if (ico) download('favicon.ico', new Blob([ico], { type: 'image/x-icon' }));
		} else if (entries.length) zipEntries();
	}
	const loaded = $derived(mode === 'make' ? !!src : entries.length > 0);
</script>

{#snippet makeSide()}
	{#if src}
		<section class="side-section" aria-labelledby="fi-src">
			<h2 id="fi-src">Source</h2>
			<p class="help src">{srcFile?.name} · {formatLabel[src.format]} · {src.width} × {src.height}</p>
			{#if src.width !== src.height}
				<div class="side-field">
					<span>The image isn’t square. Make it square by</span>
					<Segmented label="Make it square by" size="sm" bind:value={fit} options={[{ value: 'pad', label: 'Adding space' }, { value: 'crop', label: 'Cutting edges' }]} />
				</div>
			{/if}
			{#if Math.min(src.width, src.height) < 256}<p class="help warn">Smaller than 256 px: the large sizes will look soft.</p>{/if}
		</section>
	{/if}
	<section class="side-section" aria-labelledby="fi-sizes">
		<h2 id="fi-sizes">Sizes inside the .ico</h2>
		<div class="sizes">
			{#each allSizes as sz (sz)}
				<label class="size"><input type="checkbox" bind:group={sizes} value={sz} /> {sz}</label>
			{/each}
		</div>
		<p class="help">16, 32 and 48 cover browser tabs and Windows; 256 is used for large icons.</p>
	</section>
	<section class="side-section" aria-labelledby="fi-html">
		<h2 id="fi-html">HTML</h2>
		<div class="snippet">
			<code>{snippet}</code>
			<CopyButton value={snippet} label="Copy" compact />
		</div>
		<p class="help">Put favicon.ico at the root of your site and this line in the page’s head.</p>
	</section>
{/snippet}

<CanvasWorkspace
	id="favicon"
	name="Favicon generator"
	accept={mode === 'make' ? 'image/*,.heic,.heif,.avif,.ico,.bmp' : '.ico,image/x-icon,image/vnd.microsoft.icon'}
	{loaded}
	{error}
	optionsAlways
	onfiles={mode === 'make' ? openSource : openIco}
	onsample={mode === 'make' ? sample : undefined}
	onsave={save}
	saveDisabled={mode === 'make' ? !ico || busy : !entries.length}
	saveTitle={mode === 'make' ? 'Download favicon.ico (Ctrl+S)' : 'Download every image inside as PNG (.zip)'}
	openTitle={mode === 'make' ? 'Open the source image (Ctrl+O)' : 'Open an .ico file (Ctrl+O)'}
	emptyTitle={mode === 'make' ? 'Choose a square image, ideally 256 px or larger' : 'Choose an .ico file, or drop it here'}
	emptyHint={mode === 'make' ? 'It is turned into favicon.ico in this tab and never uploaded.' : 'See every size inside and save them as PNG.'}
	side={mode === 'make' ? makeSide : undefined}
	sideWidth={320}
>
	{#snippet options()}
		<Segmented label="Mode" size="sm" bind:value={mode} options={[{ value: 'make', label: 'Make an .ico' }, { value: 'open', label: 'Open an .ico' }]} />
	{/snippet}

	{#snippet stage()}
		{#if mode === 'make'}
			{#if made.length}
				<div class="previews">
					{#each made as m (m.size)}
						<figure>
							<div class="px" style:width="{Math.max(m.size, 32)}px" style:height="{Math.max(m.size, 32)}px"><img src={m.url} alt="{m.size} pixel icon" width={m.size} height={m.size} /></div>
							<figcaption>{m.size}×{m.size}<br /><button type="button" class="link" onclick={() => download(`favicon-${m.size}.png`, new Blob([m.png], { type: 'image/png' }))}>PNG</button>{m.asIs ? ' · as is' : ''}</figcaption>
						</figure>
					{/each}
				</div>
			{:else}
				<p class="stage-msg">{busy ? 'Making icons…' : 'Pick at least one size on the right.'}</p>
			{/if}
		{:else}
			<ul class="entries">
				{#each entries as x, i (i)}
					<li>
						<div class="px"><img src={x.url} alt="{x.e.width} by {x.e.height} icon" style:max-width="64px" /></div>
						<div class="info">
							<strong>{x.e.width} × {x.e.height}</strong>
							<span>{x.e.bpp}-bit · stored as {x.e.format === 'png' ? 'PNG (saved byte for byte)' : 'bitmap (converted to PNG without loss)'} · {formatBytes(x.png.length)}</span>
						</div>
						<button type="button" class="btn" onclick={() => download(entryName(x, i), new Blob([x.png], { type: 'image/png' }))}>Download PNG</button>
					</li>
				{/each}
			</ul>
		{/if}
	{/snippet}

	{#snippet status()}
		{#if mode === 'make' && src}
			<span class="ws-file">{srcFile?.name}</span>
			<span class="ws-counts">
				<span>{src.width} × {src.height}</span>
				{#if ico}<span>favicon.ico · {made.length} {made.length === 1 ? 'size' : 'sizes'} · {formatBytes(ico.length)}</span>{/if}
			</span>
			{#if busy}<span class="ws-note">Making icons…</span>{/if}
		{:else if mode === 'open' && entries.length}
			<span class="ws-file">{icoName}</span>
			<span class="ws-counts"><span>{entries.length} {entries.length === 1 ? 'image' : 'images'} inside</span></span>
		{:else}
			<span>{mode === 'make' ? 'No image open' : 'No .ico open'}</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		An .ico is a small container holding the same icon at several sizes; the browser or Windows picks the one that fits.
		Each size here is scaled from your image with Lanczos and stored as PNG inside the .ico, which every browser and
		Windows since Vista read. If your source is a PNG that already has one of the chosen sizes, that file is stored
		unchanged.
	</p>
	<p>
		Opening an .ico lists everything inside it. PNG entries are extracted exactly as stored. Older bitmap entries (with
		their 1-bit transparency mask) are decoded here and written as PNG, so nothing is lost either way.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.sizes {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
	}
	.size {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 13.5px;
		font-variant-numeric: tabular-nums;
	}
	.previews {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 28px;
		padding: 32px;
		border-radius: var(--radius-lg);
		background: var(--card);
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.25);
	}
	.stage-msg {
		margin: 0;
		font-size: 14px;
		color: var(--muted);
	}
	.entries {
		width: min(720px, 100%);
		max-height: 100%;
		margin: 0;
		padding: 6px 0;
		overflow: auto;
		list-style: none;
		border-radius: var(--radius-lg);
		background: var(--card);
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.25);
	}
	.entries li {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 20px;
	}
	.entries li + li {
		border-top: 1px solid var(--line);
	}
	.entries .px {
		flex: none;
		width: 72px;
		height: 72px;
	}
	.sizes {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.help {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
	.help.src {
		font-family: var(--font-mono);
		color: var(--text);
		overflow-wrap: anywhere;
	}
	.warn {
		color: var(--danger);
	}
	figure {
		margin: 0;
		text-align: center;
	}
	.px {
		display: grid;
		place-items: center;
		background: repeating-conic-gradient(var(--hover) 0 25%, var(--card) 0 50%) 0 0 / 8px 8px;
		border-radius: 4px;
	}
	.px img {
		image-rendering: pixelated;
	}
	figcaption {
		margin-top: 6px;
		font-size: 12px;
		color: var(--faint);
		line-height: 1.5;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: var(--text);
		text-decoration: underline;
		cursor: pointer;
	}
	.snippet {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 6px 8px 10px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}
	.snippet code {
		flex: 1;
		font-size: 12px;
		overflow-wrap: anywhere;
	}
	.info {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 13px;
		color: var(--muted);
	}
	.info strong {
		font-size: 15px;
		color: var(--text);
	}
</style>
