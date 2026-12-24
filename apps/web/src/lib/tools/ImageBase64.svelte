<script lang="ts">
	import { decodeDataInput, imageExt, imageMime, svgToDataUri, toDataUri, detectImage, type ImageKind } from '@concat/core';
	import LineEditor from '#lib/components/LineEditor.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { canvasFile } from '#lib/image/sample.js';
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

	async function open(f: File | undefined) {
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

	const DECODE_SAMPLE =
		'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiMxZDFkMWYiLz48Y2lyY2xlIGN4PSIzMiIgY3k9IjI4IiByPSIxMiIgZmlsbD0iI2Y2YjM1YyIvPjxyZWN0IHg9IjE2IiB5PSI0NCIgd2lkdGg9IjMyIiBoZWlnaHQ9IjUiIGZpbGw9IiM5Y2M0ZTQiLz48L3N2Zz4=';

	const encoding = $derived(mode === 'encode');
	let picker: HTMLInputElement;
	let dragging = $state(false);
	let copied = $state(false);

	// A small icon, the kind of image that is worth inlining.
	async function sample() {
		if (!encoding) {
			input = DECODE_SAMPLE;
			return;
		}
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const x = c.getContext('2d')!;
		x.fillStyle = '#1d1d1f';
		x.beginPath();
		x.roundRect(0, 0, 64, 64, 14);
		x.fill();
		x.fillStyle = '#f6b35c';
		x.beginPath();
		x.arc(32, 28, 12, 0, Math.PI * 2);
		x.fill();
		x.fillStyle = '#9cc4e4';
		x.fillRect(16, 44, 32, 5);
		open(await canvasFile(c, 'icon.png'));
	}

	function clear() {
		if (encoding) {
			file = null;
			openError = '';
		} else input = '';
	}

	const outText = $derived(encoding ? encoded : '');
	async function copy() {
		if (!outText) return;
		try {
			await navigator.clipboard.writeText(outText);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	function saveAny() {
		if (encoding) {
			if (file && encoded) download(`${baseName(file.name)}.${format === 'css' ? 'css' : format === 'html' ? 'html' : format === 'md' ? 'md' : 'txt'}`, encoded);
		} else save();
	}
	const canSave = $derived(encoding ? !!(file && encoded) : !!decoded.data);

	function onpaste(e: ClipboardEvent) {
		if (!encoding) return;
		const t = e.target as HTMLElement | null;
		if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
		const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
		if (f) {
			e.preventDefault();
			open(f);
		}
	}
	function onkeydown(e: KeyboardEvent) {
		if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
		const key = e.key.toLowerCase();
		if (key === 'o' && encoding) {
			e.preventDefault();
			picker.click();
		} else if (key === 's') {
			e.preventDefault();
			saveAny();
		}
	}
</script>

<svelte:window {onpaste} {onkeydown} />

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="Image to Base64">
		<div class="ws-group">
			{#if encoding}
				<button type="button" class="ws-mb" onclick={() => picker.click()} title="Open an image (Ctrl+O)">
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5v8a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H8L6.5 3.5h-3a1 1 0 0 0-1 1z" /></svg>
					Open
				</button>
			{/if}
			<button type="button" class="ws-mb" onclick={saveAny} disabled={!canSave} title={encoding ? 'Download the output as a text file (Ctrl+S)' : 'Download the image (Ctrl+S)'}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				{encoding ? 'Save' : 'Download image'}
			</button>
			{#if encoding}
				<button type="button" class="ws-mb" onclick={copy} disabled={!outText} title="Copy the output">
					{#if copied}
						<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
					{:else}
						<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
					{/if}
					<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
				</button>
			{/if}
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={sample} title="Load a small example">Sample</button>
			<button type="button" class="ws-mb" onclick={clear} disabled={encoding ? !file : !input}>Clear</button>
			<input bind:this={picker} type="file" accept="image/*,.svg,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff" hidden onchange={(e) => (open(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
		</div>
		<div class="ws-group ws-options">
			{#if encoding && file}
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
				<Segmented
					label="Output format"
					size="sm"
					bind:value={format}
					options={[
						{ value: 'uri', label: 'Data URI' },
						{ value: 'base64', label: 'Base64' },
						{ value: 'css', label: 'CSS' },
						{ value: 'html', label: 'HTML' },
						{ value: 'md', label: 'Markdown' }
					]}
				/>
				<span class="ws-sep" aria-hidden="true"></span>
			{/if}
			<Segmented
				label="Direction"
				size="sm"
				bind:value={mode}
				options={[
					{ value: 'encode', label: 'Image to Base64' },
					{ value: 'decode', label: 'Base64 to image' }
				]}
			/>
		</div>
	</div>

	{#if encoding && openError}
		<p class="ws-alert" role="alert">{openError}</p>
	{/if}

	<div class="panes">
		{#if encoding}
			<section
				class="ws-pane"
				aria-labelledby="ib-src"
				ondragover={(e) => (e.preventDefault(), (dragging = true))}
				ondragleave={() => (dragging = false)}
				ondrop={(e) => (e.preventDefault(), (dragging = false), open(e.dataTransfer?.files[0]))}
			>
				<div class="ws-pane-head">
					<span class="ws-label" id="ib-src">Image</span>
					{#if file}<span class="ws-file" title={file.name}>{file.name}</span>{/if}
				</div>
				<div class="stage">
					{#if !file}
						<button type="button" class="empty-drop" onclick={() => picker.click()}>
							<strong>Choose an image, drop it here, or paste</strong>
							<span>PNG, JPEG, WebP, GIF, SVG, AVIF, ICO and more. Read in this tab and never uploaded.</span>
						</button>
					{:else if encBroken}
						<p class="dim">This browser can’t display {file.kind ? imageExt[file.kind].toUpperCase() : 'this format'}, but it can still be encoded.</p>
					{:else}
						<img src={encPreview} alt="Preview of {file.name}" onload={(e) => (encSize = isSvg ? null : sized(e))} onerror={() => (encBroken = true)} />
					{/if}
				</div>
				{#if dragging}<div class="ws-drop" aria-hidden="true">Drop an image to encode it</div>{/if}
			</section>
			<section class="ws-pane" aria-labelledby="ib-out-label">
				<div class="ws-pane-head"><span class="ws-label" id="ib-out-label">{format === 'uri' ? 'Data URI' : format === 'base64' ? 'Base64' : format === 'css' ? 'CSS' : format === 'html' ? 'HTML' : 'Markdown'}</span></div>
				<LineEditor id="ib-out" value={encoded} readonly wrap label="Encoded output" placeholder="The encoded text appears here" />
			</section>
		{:else}
			<section class="ws-pane" aria-labelledby="ib-in-label">
				<div class="ws-pane-head"><label class="ws-label" id="ib-in-label" for="ib-in">Base64 or data URI</label></div>
				<LineEditor id="ib-in" bind:value={input} wrap placeholder="Paste data:image/png;base64,iVBORw0KGgo… or just the Base64 part. CSS url(…) and src=… wrappers are fine too." />
			</section>
			<section class="ws-pane" aria-labelledby="ib-img">
				<div class="ws-pane-head"><span class="ws-label" id="ib-img">Image</span></div>
				{#if decoded.error}
					<p class="ws-alert" role="alert">{decoded.error}</p>
				{:else if decoded.data && !decoded.data.kind}
					<p class="ws-alert" role="alert">This decodes to {formatBytes(decoded.data.bytes.length)} of data, but it isn’t an image format this tool recognizes. You can still download the raw bytes.</p>
				{:else if decoded.data?.kind && mismatch}
					<p class="mismatch">The header says <code>{decoded.data.declared}</code>, but the data is really {imageExt[decoded.data.kind].toUpperCase()}. The download uses the real type.</p>
				{/if}
				<div class="stage">
					{#if decoded.data?.kind}
						{#if decBroken}
							<p class="dim">This browser can’t display {imageExt[decoded.data.kind].toUpperCase()}, but you can download it.</p>
						{:else}
							<img src={decPreview} alt="Decoded from the Base64 input" onload={(e) => (decSize = decoded.data?.kind === 'svg' ? null : sized(e))} onerror={() => (decBroken = true)} />
						{/if}
					{:else if !decoded.data && !decoded.error}
						<p class="dim">The decoded image appears here.</p>
					{/if}
				</div>
			</section>
		{/if}
	</div>

	<footer class="ws-status">
		{#if encoding}
			<span class="ws-state" class:ok={!!file}><span class="ws-dot" aria-hidden="true"></span>{file ? 'Encoded' : 'No image open'}</span>
			{#if file}
				<span class="ws-counts">
					<span>{file.mime}</span>
					{#if encSize}<span>{encSize.w} × {encSize.h}</span>{/if}
					<span>File {formatBytes(file.bytes.length)}</span>
					<span>Encoded {formatBytes(encoded.length)}</span>
				</span>
				<span class="ws-extra">{growth >= 0 ? '+' : ''}{growth}% larger</span>
			{/if}
		{:else}
			<span class="ws-state" class:ok={!!decoded.data?.kind} class:bad={!!decoded.error}>
				<span class="ws-dot" aria-hidden="true"></span>
				{decoded.error ? 'Could not decode' : decoded.data ? (decoded.data.kind ? 'Decoded' : 'Not an image') : 'Waiting for input'}
			</span>
			{#if decoded.data}
				<span class="ws-counts">
					<span>{decMime}</span>
					{#if decSize}<span>{decSize.w} × {decSize.h}</span>{/if}
					<span>{formatBytes(decoded.data.bytes.length)}</span>
				</span>
			{/if}
		{/if}
		<span class="ws-local">Runs in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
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
</div>

<style>
	.ws-mb svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.panes {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}
	.stage {
		display: grid;
		place-items: center;
		flex: 1;
		min-height: 0;
		padding: 24px;
		overflow: auto;
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.stage img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		image-rendering: auto;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.empty-drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		max-width: 380px;
		padding: 28px 32px;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--card);
		font: inherit;
		color: var(--muted);
		text-align: center;
		cursor: pointer;
	}
	.empty-drop:hover {
		background: var(--hover-soft);
	}
	.empty-drop strong {
		font-weight: 600;
		color: var(--text);
	}
	.empty-drop span {
		font-size: 13px;
	}
	.dim {
		margin: 0;
		font-size: 13.5px;
		color: var(--faint);
	}
	.mismatch {
		margin: 0;
		padding: 10px 16px;
		border-bottom: 1px solid var(--line);
		font-size: 13px;
		color: var(--muted);
	}
	@media (max-width: 960px) {
		.panes {
			grid-template-columns: minmax(0, 1fr);
			grid-auto-rows: minmax(260px, 1fr);
		}
	}
</style>
