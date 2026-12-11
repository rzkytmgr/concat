<script lang="ts">
	import { comparePixels, formatLabel, iccName, readMetadata, setExif, stripMetadata, type MetaItem, type MetaReport } from '@concat/core';
	import ImageDrop from '#lib/components/ImageDrop.svelte';
	import ValueList from '#lib/components/ValueList.svelte';
	import { download } from '#lib/download.js';
	import { decodeImage, formatBytes, readFile, baseName } from '#lib/image/client.js';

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
		try {
			const b = await readFile(f);
			file = f;
			bytes = b;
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
</script>

<ImageDrop onfiles={open} compact={!!file} title={file ? 'Open another image' : 'Choose a photo or image, drop it here, or paste'} />
{#if error}<p class="notice is-error" role="alert">{error}</p>{/if}

{#if file && bytes}
	<div class="layout">
		<div class="col">
			<section class="card" aria-labelledby="ex-sum">
				<div class="card-head">
					<h2 class="card-title" id="ex-sum">{file.name}</h2>
					<span class="hint">{report ? formatLabel[report.format] : 'Unknown format'} · {formatBytes(bytes.length)}</span>
				</div>
				{#if summary.length}
					<ValueList rows={summary} />
				{:else}
					<p class="empty">No camera details found.</p>
				{/if}
				{#if gps}
					<div class="gps">
						<strong>This file shows where it was taken.</strong>
						<span>Anyone you send the original to can read the location.</span>
						<a class="btn quiet" href={osm} target="_blank" rel="noopener noreferrer">View on OpenStreetMap ↗</a>
					</div>
				{/if}
			</section>

			{#if report}
				<section class="card" aria-labelledby="ex-blocks">
					<div class="card-head">
						<h2 class="card-title" id="ex-blocks">Metadata blocks</h2>
						<span class="hint">{report.items.length ? `${formatBytes(report.items.reduce((n, i) => n + i.size, 0))} in total` : 'none'}</span>
					</div>
					{#if report.items.length}
						<ValueList rows={report.items.map((i) => ({ name: i.label, value: formatBytes(i.size), note: i.kind === 'ICC' && report?.icc ? iccName(report.icc) : undefined }))} />
					{:else}
						<p class="empty">No metadata blocks. Only the image itself is in this file.</p>
					{/if}
				</section>
			{:else if readError}
				<p class="notice">{readError}</p>
			{/if}

			{#each groups as g (g.id)}
				<details class="card group">
					<summary class="card-head"><h2 class="card-title">{g.name}</h2><span class="hint">{g.rows.length} {g.rows.length === 1 ? 'field' : 'fields'}</span></summary>
					<ValueList rows={g.rows} />
				</details>
			{/each}
		</div>

		<div class="col side">
			<section class="card" aria-labelledby="ex-strip">
				<div class="card-head"><h2 class="card-title" id="ex-strip">Remove</h2></div>
				<div class="card-body stack">
					{#if report?.editable}
						<label class="switch"><input type="checkbox" bind:checked={keepIcc} /> Keep the colour profile</label>
						<label class="switch"><input type="checkbox" bind:checked={keepOrientation} /> Keep the rotation (orientation only)</label>
						<button type="button" class="btn primary" onclick={() => strip(false)} disabled={working}>Remove all metadata</button>
						<button type="button" class="btn" onclick={() => strip(true)} disabled={working || !report.hasGps}>Remove only the location</button>
						<p class="field-help">The compressed image data is copied unchanged, so quality and pixels stay exactly the same.</p>
					{:else}
						<p class="field-help">
							Removing metadata without re-encoding works for JPEG, PNG and WebP. For {report ? formatLabel[report.format] : 'this file'}, use the
							Image converter, which leaves metadata out unless you ask to keep it.
						</p>
					{/if}
				</div>
			</section>

			{#if report?.editable}
				<section class="card" aria-labelledby="ex-edit">
					<div class="card-head"><h2 class="card-title" id="ex-edit">Edit</h2></div>
					<div class="card-body stack">
						<div class="field">
							<label class="field-label" for="ex-artist">Artist</label>
							<input id="ex-artist" class="input" bind:value={edit.artist} />
						</div>
						<div class="field">
							<label class="field-label" for="ex-copy">Copyright</label>
							<input id="ex-copy" class="input" bind:value={edit.copyright} placeholder="© 2026 Name" />
						</div>
						<div class="field">
							<label class="field-label" for="ex-desc">Description</label>
							<input id="ex-desc" class="input" bind:value={edit.description} />
						</div>
						<div class="field">
							<label class="field-label" for="ex-date">Date taken</label>
							<input id="ex-date" class="input" type="datetime-local" step="1" bind:value={edit.taken} />
						</div>
						<button type="button" class="btn" onclick={saveEdits} disabled={working}>Save a copy with these values</button>
						<p class="field-help">Editing rewrites the EXIF block. Camera maker notes are dropped because their internal offsets wouldn’t survive the rewrite.</p>
					</div>
				</section>
			{/if}

			{#if result}
				<section class="card" aria-labelledby="ex-done" aria-live="polite">
					<div class="card-head"><h2 class="card-title" id="ex-done">Downloaded</h2><span class="hint">{formatBytes(result.size)}</span></div>
					<div class="card-body stack">
						<p class="ok">{result.name}</p>
						<p class="ok">{result.verified}</p>
						{#if result.removed.length}
							<p class="field-help">Removed: {result.removed.map((r) => r.label).join(', ')}.</p>
						{/if}
						<p class="field-help">Left in the file: {result.remaining.length ? result.remaining.map((r) => r.label).join(', ') : 'nothing'}.</p>
					</div>
				</section>
			{/if}
		</div>
	</div>
{/if}

<div class="notes">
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
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--faint);
	}
	.gps {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
		padding: 14px 24px;
		border-top: 1px solid var(--line);
		background: var(--danger-soft);
		font-size: 13.5px;
		border-radius: 0 0 var(--radius-lg) var(--radius-lg);
	}
	.gps strong {
		color: var(--danger);
	}
	.gps a {
		margin-left: auto;
	}
	.group summary {
		cursor: pointer;
		list-style: none;
	}
	.group summary::-webkit-details-marker {
		display: none;
	}
	.group:not([open]) summary {
		border-bottom: 0;
	}
	.ok {
		margin: 0;
		font-size: 13.5px;
		color: var(--success);
		overflow-wrap: anywhere;
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
