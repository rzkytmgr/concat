<script lang="ts">
	import { decodeDataInput, imageExt, imageMime, svgToDataUri, toDataUri, detectImage, type ImageKind } from '@concat/core';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download } from '#lib/download.js';
	import { baseName, formatBytes } from '#lib/image/client.js';

	type Mode = 'encode' | 'decode';
	type Format = 'uri' | 'base64' | 'css' | 'html' | 'md';

	const LIMIT = 25 * 1024 * 1024;

	let mode = $state<Mode>('encode');

	let file = $state<{ name: string; bytes: Uint8Array<ArrayBuffer>; kind: ImageKind | null; mime: string } | null>(null);
	let openError = $state('');
	let format = $state<Format>('uri');
	let svgMode = $state<'base64' | 'url'>('url');
	let encSize = $state<{ w: number; h: number } | null>(null);
	let encBroken = $state(false);

	async function open(files: PickedFile[]) {
		const f = files[0]?.file;
		if (!f) return;
		openError = '';
		if (f.size > LIMIT) {
			openError = `This file is ${formatBytes(f.size)}. Images over ${formatBytes(LIMIT)} make strings too long to be useful, so they aren’t converted.`;
			return;
		}
		const bytes = new Uint8Array(await f.arrayBuffer());
		const kind = detectImage(bytes);
		if (!kind && !f.type.startsWith('image/')) {
			openError = 'This file doesn’t look like an image.';
			return;
		}
		encSize = null;
		encBroken = false;
		file = { name: f.name, bytes, kind, mime: kind ? imageMime[kind] : f.type };
	}

	const isSvg = $derived(file?.kind === 'svg');

	const dataUri = $derived.by(() => {
		if (!file) return '';
		if (isSvg && svgMode === 'url') return svgToDataUri(new TextDecoder().decode(file.bytes));
		return toDataUri(file.bytes, file.mime);
	});

	const encoded = $derived.by(() => {
		if (!file) return '';
		const alt = baseName(file.name).replace(/[-_]+/g, ' ');
		switch (format) {
			case 'base64':
				return dataUri.startsWith('data:image/svg+xml,') ? toDataUri(file.bytes, file.mime).split(',')[1] : dataUri.split(',')[1];
			case 'css':
				return `background-image: url("${dataUri.replace(/"/g, '%22')}");`;
			case 'html':
				return `<img src="${dataUri.replace(/"/g, '&quot;')}" alt="${alt.replace(/"/g, '&quot;')}"${encSize ? ` width="${encSize.w}" height="${encSize.h}"` : ''} />`;
			case 'md':
				return `![${alt.replace(/[[\]]/g, '')}](${dataUri.replace(/[()\s]/g, (c) => encodeURIComponent(c))})`;
			default:
				return dataUri;
		}
	});

	const growth = $derived(file && encoded ? Math.round((encoded.length / file.bytes.length - 1) * 100) : 0);

	const encPreview = $derived.by(() => {
		if (!file) return '';
		return URL.createObjectURL(new Blob([file.bytes], { type: file.mime }));
	});
	$effect(() => {
		const url = encPreview;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	let input = $state('');
	let decSize = $state<{ w: number; h: number } | null>(null);
	let decBroken = $state(false);

	const decoded = $derived.by(() => {
		if (!input.trim()) return { data: null, error: '' };
		try {
			return { data: decodeDataInput(input), error: '' };
		} catch (e) {
			return { data: null, error: (e as Error).message };
		}
	});

	const decMime = $derived(decoded.data?.kind ? imageMime[decoded.data.kind] : (decoded.data?.declared ?? 'application/octet-stream'));
	const mismatch = $derived(
		!!decoded.data?.kind && !!decoded.data.declared && decoded.data.declared !== imageMime[decoded.data.kind] && !(decoded.data.kind === 'jpeg' && decoded.data.declared === 'image/jpg')
	);

	const decPreview = $derived.by(() => {
		const d = decoded.data;
		if (!d?.kind) return '';
		return URL.createObjectURL(new Blob([d.bytes], { type: decMime }));
	});
	$effect(() => {
		const url = decPreview;
		decSize = null;
		decBroken = false;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function save() {
		const d = decoded.data;
		if (!d) return;
		download(`image.${d.kind ? imageExt[d.kind] : 'bin'}`, new Blob([d.bytes], { type: decMime }));
	}

	const sized = (e: Event) => {
		const img = e.currentTarget as HTMLImageElement;
		return img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null;
	};
</script>

<div class="toolbar">
	<Segmented
		label="Direction"
		bind:value={mode}
		options={[
			{ value: 'encode', label: 'Image to Base64' },
			{ value: 'decode', label: 'Base64 to image' }
		]}
	/>
</div>

{#if mode === 'encode'}
	<FileDrop
		accept="image/*,.svg,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff"
		onfiles={open}
		compact={!!file}
		title={file ? 'Open another image' : 'Choose an image, drop it here, or paste'}
		hint="PNG, JPEG, WebP, GIF, SVG, AVIF, ICO and more. The file is read in this tab and never uploaded."
	/>
	{#if openError}<p class="notice is-error top" role="alert">{openError}</p>{/if}

	{#if file}
		<div class="pair">
			<section class="card" aria-labelledby="ib-src">
				<div class="card-head">
					<h2 class="card-title" id="ib-src">{file.name}</h2>
				</div>
				<div class="preview">
					{#if encBroken}
						<p class="dim">This browser can’t display {file.kind ? imageExt[file.kind].toUpperCase() : 'this format'}, but it can still be encoded.</p>
					{:else}
						<img src={encPreview} alt="Preview of {file.name}" onload={(e) => (encSize = isSvg ? null : sized(e))} onerror={() => (encBroken = true)} />
					{/if}
				</div>
				<dl class="facts">
					<div><dt>Type</dt><dd>{file.mime}</dd></div>
					{#if encSize}<div><dt>Size</dt><dd>{encSize.w} × {encSize.h}</dd></div>{/if}
					<div><dt>File</dt><dd>{formatBytes(file.bytes.length)}</dd></div>
					<div><dt>Encoded</dt><dd>{formatBytes(encoded.length)} <span class="dim">({growth >= 0 ? '+' : ''}{growth}%)</span></dd></div>
				</dl>
			</section>

			<section class="card out" aria-labelledby="ib-out">
				<div class="card-head">
					<h2 class="card-title" id="ib-out">Output</h2>
					<div class="card-actions"><CopyButton value={encoded} label="Copy output" /></div>
				</div>
				<div class="opts">
					<Segmented
						label="Output format"
						size="sm"
						bind:value={format}
						options={[
							{ value: 'uri', label: 'Data URI' },
							{ value: 'base64', label: 'Base64 only' },
							{ value: 'css', label: 'CSS' },
							{ value: 'html', label: 'HTML' },
							{ value: 'md', label: 'Markdown' }
						]}
					/>
					{#if isSvg && format !== 'base64'}
						<Segmented
							label="SVG encoding"
							size="sm"
							bind:value={svgMode}
							options={[
								{ value: 'url', label: 'URL-encoded' },
								{ value: 'base64', label: 'Base64' }
							]}
						/>
					{/if}
				</div>
				<textarea class="editor is-data" aria-label="Encoded output" value={encoded} readonly spellcheck="false"></textarea>
			</section>
		</div>
	{/if}
{:else}
	<div class="pair">
		<div class="card">
			<div class="card-head">
				<label class="card-title" for="ib-in">Base64 or data URI</label>
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
				</div>
			</div>
			<textarea
				id="ib-in"
				class="editor is-data"
				bind:value={input}
				spellcheck="false"
				placeholder="Paste data:image/png;base64,iVBORw0KGgo… or just the Base64 part. CSS url(…) and src=… wrappers are fine too."
			></textarea>
		</div>

		<section class="card" aria-labelledby="ib-img">
			<div class="card-head">
				<h2 class="card-title" id="ib-img">Image</h2>
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={save} disabled={!decoded.data}>
						<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
						Download
					</button>
				</div>
			</div>
			{#if decoded.error}
				<p class="notice is-error" role="alert">{decoded.error}</p>
			{:else if !decoded.data}
				<p class="empty">The decoded image appears here.</p>
			{:else}
				{#if !decoded.data.kind}
					<p class="notice is-error" role="alert">
						This decodes to {formatBytes(decoded.data.bytes.length)} of data, but it isn’t an image format this tool recognizes. You can still download the raw bytes.
					</p>
				{:else}
					{#if mismatch}
						<p class="notice warn">The header says <code>{decoded.data.declared}</code>, but the data is really {imageExt[decoded.data.kind].toUpperCase()}. The download uses the real type.</p>
					{/if}
					<div class="preview">
						{#if decBroken}
							<p class="dim">This browser can’t display {imageExt[decoded.data.kind].toUpperCase()}, but you can download it.</p>
						{:else}
							<img src={decPreview} alt="Decoded from the Base64 input" onload={(e) => (decSize = decoded.data?.kind === 'svg' ? null : sized(e))} onerror={() => (decBroken = true)} />
						{/if}
					</div>
				{/if}
				<dl class="facts">
					<div><dt>Type</dt><dd>{decMime}</dd></div>
					{#if decSize}<div><dt>Size</dt><dd>{decSize.w} × {decSize.h}</dd></div>{/if}
					<div><dt>File</dt><dd>{formatBytes(decoded.data.bytes.length)}</dd></div>
				</dl>
			{/if}
		</section>
	</div>
{/if}

<div class="notes">
	<p>
		Base64 turns every 3 bytes into 4 characters, so the text is about a third larger than the file. That’s fine for icons and
		small images inlined in CSS or HTML, where it saves a request, but for photos a normal image file is smaller and can be
		cached.
	</p>
	<p>
		SVG doesn’t need Base64 at all. The URL-encoded form keeps the markup mostly readable and is usually shorter: whitespace
		is collapsed, double quotes become single quotes, and only characters that would break a URL are escaped.
	</p>
	<p>
		When decoding, the real type is read from the data itself rather than trusted from the <code>data:</code> header, so a
		mislabeled image still downloads with the right extension.
	</p>
</div>

<style>
	.top {
		margin-top: 16px;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.preview {
		display: grid;
		place-items: center;
		min-height: 160px;
		max-height: 420px;
		margin: 0 24px;
		padding: 16px;
		border-radius: var(--radius-sm);
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
		overflow: hidden;
	}
	.preview img {
		display: block;
		max-width: 100%;
		max-height: 388px;
		object-fit: contain;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 24px;
		margin: 0;
		padding: 16px 24px 20px;
		font-size: 13.5px;
	}
	.facts dt {
		color: var(--faint);
		font-size: 12px;
	}
	.facts dd {
		margin: 2px 0 0;
		font-variant-numeric: tabular-nums;
	}
	.dim {
		margin: 0;
		color: var(--faint);
		font-size: 13px;
	}
	.opts {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		padding: 0 24px 4px;
	}
	.out .editor {
		min-height: 320px;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.warn {
		background: var(--well);
	}
	@media (max-width: 900px) {
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
