<script lang="ts">
	import { comparePixels, formatLabel, iccName, readMetadata, setExif, stripMetadata, type MetaItem, type MetaReport } from '@concat/core';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import { download } from '#lib/download.js';
	import { decodeImage, formatBytes, readFile, baseName } from '#lib/image/client.js';
	import { displayable } from '#lib/image/pipeline.js';
	import { sampleExifJpeg } from '#lib/image/sample.js';

	let file = $state<File | null>(null);
	let bytes = $state.raw<Uint8Array<ArrayBuffer> | null>(null);
	let report = $state.raw<MetaReport | null>(null);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let tags = $state.raw<Record<string, Record<string, any>> | null>(null);
	let gps = $state<{ latitude: number; longitude: number } | null>(null);
	let error = $state('');
	let readError = $state('');

	let keepIcc = $state(true);
	let keepOrientation = $state(true);
	let result = $state<{ name: string; size: number; removed: MetaItem[]; verified: string; remaining: MetaItem[] } | null>(null);
	let working = $state(false);

	let edit = $state({ artist: '', copyright: '', description: '', taken: '' });

	async function open(files: File[]) {
		error = readError = '';
		result = null;
		const f = files[0];
		if (!f) return;
		try {
			const b = await readFile(f);
			file = f;
			bytes = b;
			if (url) URL.revokeObjectURL(url);
			url = URL.createObjectURL(f);
			try {
				report = readMetadata(b);
			} catch (e) {
				report = null;
				readError = e instanceof Error ? e.message : String(e);
			}
			const { default: exifr } = await import('exifr');
			tags = await exifr
				.parse(b, { tiff: true, exif: true, gps: true, interop: true, ifd1: false, iptc: true, xmp: true, icc: true, jfif: true, ihdr: true, makerNote: false, mergeOutput: false, translateValues: true, reviveValues: true, sanitize: true })
				.catch(() => null);
			const g = await exifr.gps(b).catch(() => null);
			gps = g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude) ? { latitude: g.latitude, longitude: g.longitude } : null;
			const ifd0 = tags?.ifd0 ?? {};
			const ex = tags?.exif ?? {};
			edit = {
				artist: str(ifd0.Artist),
				copyright: str(ifd0.Copyright),
				description: str(ifd0.ImageDescription),
				taken: ex.DateTimeOriginal instanceof Date ? toLocalInput(ex.DateTimeOriginal) : ''
			};
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
	const pad = (n: number) => String(n).padStart(2, '0');
	const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

	function show(v: unknown): string {
		if (v instanceof Date) return toLocalInput(v).replace('T', ' ');
		if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `${(v as Uint8Array).length} bytes of binary data`;
		if (Array.isArray(v)) return v.map(show).join(', ');
		if (v && typeof v === 'object') return JSON.stringify(v);
		return String(v);
	}

	const summary = $derived.by(() => {
		if (!tags) return [];
		const i = tags.ifd0 ?? {};
		const e = tags.exif ?? {};
		const exposure = [
			e.ExposureTime ? (e.ExposureTime < 1 ? `1/${Math.round(1 / e.ExposureTime)} s` : `${e.ExposureTime} s`) : '',
			e.FNumber ? `f/${e.FNumber}` : '',
			e.ISO ? `ISO ${e.ISO}` : '',
			e.FocalLength ? `${e.FocalLength} mm${e.FocalLengthIn35mmFormat ? ` (${e.FocalLengthIn35mmFormat} mm equiv.)` : ''}` : ''
		].filter(Boolean);
		return [
			{ name: 'Camera', value: [i.Make, i.Model].filter(Boolean).join(' ') },
			{ name: 'Lens', value: str(e.LensModel) },
			{ name: 'Taken', value: e.DateTimeOriginal ? show(e.DateTimeOriginal) + (e.OffsetTimeOriginal ? ` (UTC${e.OffsetTimeOriginal})` : '') : '' },
			{ name: 'Exposure', value: exposure.join(' · ') },
			{ name: 'Software', value: str(i.Software) },
			{ name: 'Author', value: [str(i.Artist), str(i.Copyright)].filter(Boolean).join(' · ') },
			{ name: 'Location', value: gps ? `${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}` : '' }
		].filter((r) => r.value);
	});

	const groupNames: Record<string, string> = {
		ifd0: 'Image (IFD0)',
		exif: 'Exif',
		gps: 'GPS',
		interop: 'Interoperability',
		iptc: 'IPTC',
		xmp: 'XMP',
		icc: 'ICC profile',
		jfif: 'JFIF',
		ihdr: 'PNG header'
	};
	const groups = $derived(
		tags
			? Object.entries(tags)
					.filter(([, v]) => v && typeof v === 'object' && Object.keys(v).length)
					.map(([k, v]) => ({ id: k, name: groupNames[k] ?? k, rows: Object.entries(v).map(([name, value]) => ({ name, value: show(value) })) }))
			: []
	);

	const ext = $derived(file?.name.match(/\.[^.]+$/)?.[0] ?? '');

	async function verify(a: Uint8Array, b: Uint8Array): Promise<string> {
		try {
			const [x, y] = await Promise.all([decodeImage(a), decodeImage(b)]);
			const c = comparePixels(x, y);
			return c.identical ? 'Verified: both files decode to identical pixels.' : `Warning: ${c.different} pixels decode differently.`;
		} catch {
			return 'The image data was copied byte for byte (this format couldn’t be decoded here to double-check).';
		}
	}

	async function finishWith(out: Uint8Array<ArrayBuffer>, removed: MetaItem[], suffix: string) {
		const name = `${baseName(file!.name)}-${suffix}${ext}`;
		const verified = keepOrientation || report?.orientation === 1 || suffix !== 'clean' ? await verify(bytes!, out) : 'The image data was copied byte for byte; it now shows without rotation.';
		download(name, new Blob([out], { type: file!.type || 'application/octet-stream' }));
		const remaining = readMetadata(out).items.map((i) => (i.kind === 'EXIF' && i.size <= 40 ? { ...i, label: 'EXIF with only the rotation' } : i));
		result = { name, size: out.length, removed, verified, remaining };
	}

	async function strip(gpsOnly: boolean) {
		if (!bytes) return;
		working = true;
		error = '';
		try {
			const { bytes: out, removed } = stripMetadata(bytes, { keepIcc, keepOrientation, gpsOnly });
			await finishWith(out, removed, gpsOnly ? 'no-location' : 'clean');
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		working = false;
	}

	const toBinary = (b: Uint8Array) => {
		let s = '';
		for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
		return s;
	};

	async function saveEdits() {
		if (!bytes || !report) return;
		working = true;
		error = '';
		try {
			const { default: piexif } = await import('piexifjs');
			const obj = report.exif ? piexif.load('Exif\0\0' + toBinary(report.exif)) : { '0th': {}, Exif: {}, GPS: {} };
			obj['0th'] ??= {};
			obj.Exif ??= {};
			const set = (ifd: Record<number, unknown>, tag: number, v: string) => (v.trim() ? (ifd[tag] = v.trim()) : delete ifd[tag]);
			set(obj['0th'], piexif.ImageIFD.Artist, edit.artist);
			set(obj['0th'], piexif.ImageIFD.Copyright, edit.copyright);
			set(obj['0th'], piexif.ImageIFD.ImageDescription, edit.description);
			const t = edit.taken ? edit.taken.replace('T', ' ').replace(/-/g, ':').padEnd(19, ':00').slice(0, 19) : '';
			set(obj.Exif, piexif.ExifIFD.DateTimeOriginal, t);
			delete obj.Exif[piexif.ExifIFD.MakerNote];
			const dumped = piexif.dump(obj);
			const tiff = Uint8Array.from(dumped.slice(6), (c) => c.charCodeAt(0));
			await finishWith(setExif(bytes, tiff), [], 'edited');
		} catch (e) {
			error = `Couldn’t rewrite this file’s EXIF: ${e instanceof Error ? e.message : String(e)}`;
		}
		working = false;
	}

	const osm = $derived(gps ? `https://www.openstreetmap.org/?mlat=${gps.latitude.toFixed(6)}&mlon=${gps.longitude.toFixed(6)}#map=16/${gps.latitude.toFixed(5)}/${gps.longitude.toFixed(5)}` : '');

	let url = $state('');
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	const canShow = $derived(!!report && displayable(report.format));
	const blockBytes = $derived(report ? report.items.reduce((n, i) => n + i.size, 0) : 0);

	async function sample() {
		error = '';
		open([await sampleExifJpeg()]);
	}
</script>

{#snippet kv(rows: { name: string; value: string; note?: string }[])}
	<dl class="kv">
		{#each rows as r (r.name)}
			<dt>{r.name}{#if r.note}<small>{r.note}</small>{/if}</dt>
			<dd>{r.value}</dd>
		{/each}
	</dl>
{/snippet}

<CanvasWorkspace
	id="exif"
	name="EXIF viewer"
	loaded={!!(file && bytes)}
	{error}
	onfiles={open}
	onsample={sample}
	emptyTitle="Choose a photo or image, drop it here, or paste"
	emptyHint="Its metadata is read in this tab and never uploaded."
	sideWidth={460}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={() => strip(false)} disabled={working || !report?.editable} title={report?.editable ? 'Download a copy without metadata' : 'Removing works for JPEG, PNG and WebP'}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.5 8.5h5l.5-8.5" /></svg>
			Remove all
		</button>
		<button type="button" class="ws-mb" onclick={() => strip(true)} disabled={working || !report?.editable || !report?.hasGps} title={report?.hasGps ? 'Download a copy without the GPS position' : 'This file has no location'}>
			Remove location
		</button>
	{/snippet}

	{#snippet options()}
		{#if report?.editable}
			<label class="switch"><input type="checkbox" bind:checked={keepIcc} /> Keep colour profile</label>
			<label class="switch"><input type="checkbox" bind:checked={keepOrientation} /> Keep rotation</label>
		{/if}
	{/snippet}

	{#snippet stage()}
		{#if url && canShow}
			<img class="photo" src={url} alt={file?.name ?? 'Image'} style:max-width="{stageWidth}px" style:max-height="{stageHeight}px" />
		{:else}
			<p class="stage-msg">The browser can’t show {report ? formatLabel[report.format] : 'this format'} here, but its metadata is read on the right.</p>
		{/if}
	{/snippet}

	{#snippet side()}
		{#if file && bytes}
			{#if result}
				<section class="side-section done" aria-labelledby="ex-done" aria-live="polite">
					<div class="sec-head">
						<h2 id="ex-done">Downloaded</h2>
						<button type="button" class="ws-link" onclick={() => (result = null)}>Dismiss</button>
					</div>
					<p class="ok">{result.name} · {formatBytes(result.size)}</p>
					<p class="ok">{result.verified}</p>
					{#if result.removed.length}<p class="help">Removed: {result.removed.map((r) => r.label).join(', ')}.</p>{/if}
					<p class="help">Left in the file: {result.remaining.length ? result.remaining.map((r) => r.label).join(', ') : 'nothing'}.</p>
				</section>
			{/if}

			<section class="side-section" aria-labelledby="ex-sum">
				<h2 id="ex-sum">Summary</h2>
				{#if summary.length}
					{@render kv(summary)}
				{:else}
					<p class="help">No camera details found.</p>
				{/if}
				{#if gps}
					<div class="gps">
						<strong>This file shows where it was taken.</strong>
						<span>Anyone you send the original to can read the location.</span>
						<a class="ws-link" href={osm} target="_blank" rel="noopener noreferrer">View on OpenStreetMap ↗</a>
					</div>
				{/if}
			</section>

			{#if report}
				<section class="side-section" aria-labelledby="ex-blocks">
					<h2 id="ex-blocks">Metadata blocks <span class="dim">{report.items.length ? formatBytes(blockBytes) : 'none'}</span></h2>
					{#if report.items.length}
						{@render kv(report.items.map((i) => ({ name: i.label, value: formatBytes(i.size), note: i.kind === 'ICC' && report?.icc ? iccName(report.icc) : undefined })))}
					{:else}
						<p class="help">No metadata blocks. Only the image itself is in this file.</p>
					{/if}
					{#if !report.editable}
						<p class="help">Removing metadata without re-encoding works for JPEG, PNG and WebP. For {formatLabel[report.format]}, use the Image converter, which leaves metadata out unless you ask to keep it.</p>
					{/if}
				</section>
			{:else if readError}
				<section class="side-section"><p class="help">{readError}</p></section>
			{/if}

			{#if groups.length}
				<section class="side-section" aria-labelledby="ex-all">
					<h2 id="ex-all">All fields</h2>
					{#each groups as g (g.id)}
						<details class="group">
							<summary>{g.name} <span class="dim">{g.rows.length}</span></summary>
							{@render kv(g.rows)}
						</details>
					{/each}
				</section>
			{/if}

			{#if report?.editable}
				<section class="side-section" aria-labelledby="ex-edit">
					<h2 id="ex-edit">Edit</h2>
					<div class="two">
						<label class="side-field"><span>Artist</span><input id="ex-artist" class="ws-input" bind:value={edit.artist} /></label>
						<label class="side-field"><span>Copyright</span><input id="ex-copy" class="ws-input" bind:value={edit.copyright} placeholder="© 2026 Name" /></label>
					</div>
					<label class="side-field"><span>Description</span><input id="ex-desc" class="ws-input" bind:value={edit.description} /></label>
					<label class="side-field"><span>Date taken</span><input id="ex-date" class="ws-input" type="datetime-local" step="1" bind:value={edit.taken} /></label>
					<button type="button" class="btn" onclick={saveEdits} disabled={working}>Save a copy with these values</button>
					<p class="help">Editing rewrites the EXIF block. Camera maker notes are dropped because their internal offsets wouldn’t survive the rewrite.</p>
				</section>
			{/if}
		{/if}
	{/snippet}

	{#snippet status()}
		{#if file && bytes}
			<span class="ws-file">{file.name}</span>
			<span class="ws-counts">
				<span>{report ? formatLabel[report.format] : 'Unknown format'}</span>
				<span>{formatBytes(bytes.length)}</span>
				{#if report}<span>{report.items.length} {report.items.length === 1 ? 'block' : 'blocks'}{report.items.length ? ` · ${formatBytes(blockBytes)}` : ''}</span>{/if}
			</span>
			{#if gps}<span class="ws-note warn">Has a GPS location</span>{/if}
			{#if working}<span class="ws-note">Working…</span>{/if}
		{:else}
			<span>No image open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Photos from phones and cameras usually carry the camera model, the date and time, and often the exact place they were
		taken. Some phones also add a second picture or depth map after the end of the JPEG. Everything listed here is read
		in this tab; the file isn’t uploaded.
	</p>
	<p>
		Removing metadata keeps the compressed image data as it is and only drops the blocks around it, then decodes both
		files to check the pixels match. Removing “only the location” empties the GPS directory in place, and also drops XMP
		when it repeats the coordinates. Reading works for JPEG, PNG, WebP, HEIC, AVIF and TIFF; removing and editing for
		JPEG, PNG and WebP.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.photo {
		display: block;
		object-fit: contain;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.stage-msg {
		max-width: 420px;
		margin: 0;
		font-size: 14px;
		text-align: center;
		color: var(--muted);
	}
	.side-section > h2 .dim,
	.dim {
		margin-left: 4px;
		font-family: var(--font-mono);
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
		color: var(--faint);
	}
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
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
	/* Name on the left, value on the right; long values wrap. */
	.kv {
		display: grid;
		grid-template-columns: minmax(96px, 38%) minmax(0, 1fr);
		gap: 6px 14px;
		margin: 0;
		font-size: 13px;
	}
	.kv dt {
		display: flex;
		flex-direction: column;
		color: var(--muted);
	}
	.kv dt small {
		font-size: 11.5px;
		color: var(--faint);
	}
	.kv dd {
		margin: 0;
		font-family: var(--font-mono);
		font-size: 12.5px;
		overflow-wrap: anywhere;
		user-select: all;
	}
	.gps {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px 12px;
		border-radius: var(--radius-sm);
		background: var(--danger-soft);
		font-size: 13px;
	}
	.gps strong {
		color: var(--danger);
	}
	.gps a {
		align-self: flex-start;
		margin-left: -4px;
	}
	.group summary {
		padding: 6px 0;
		font-size: 13.5px;
		font-weight: 500;
		cursor: pointer;
	}
	.group[open] summary {
		margin-bottom: 6px;
	}
	.group + .group {
		border-top: 1px solid var(--line);
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field input {
		width: 100%;
		min-width: 0;
	}
	.help {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
	.done {
		background: color-mix(in srgb, #30a46c 6%, transparent);
	}
	.ok {
		margin: 0;
		font-size: 13px;
		color: var(--success);
		overflow-wrap: anywhere;
	}
	.warn {
		color: var(--danger);
	}
	.switch {
		font-size: 13.5px;
	}
</style>
