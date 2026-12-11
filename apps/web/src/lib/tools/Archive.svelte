<script lang="ts">
	import { onMount } from 'svelte';
	import { archiveExt, makeArchive, openArchive, type ArchiveKind, type ArchiveListing, type FileEntry } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import { download } from '#lib/download.js';
	import { formatBytes } from '#lib/image/client.js';

	let mode = $state<'create' | 'open'>('create');

	interface Item {
		id: number;
		path: string;
		file: File;
	}
	let items = $state<Item[]>([]);
	let kind = $state<ArchiveKind>('zip');
	let level = $state<0 | 1 | 6 | 9>(6);
	let name = $state('archive');
	let packing = $state(false);
	let packError = $state('');
	let lastSize = $state<number | null>(null);
	let nextId = 1;

	const total = $derived(items.reduce((n, i) => n + i.file.size, 0));
	const compressible = $derived(kind !== 'tar');

	function add(picked: PickedFile[]) {
		const known = new Set(items.map((i) => i.path));
		for (const p of picked) {
			if (known.has(p.path)) continue;
			known.add(p.path);
			items.push({ id: nextId++, path: p.path, file: p.file });
		}
		if (items.length > 1 && kind === 'gz') kind = 'tar.gz';
		if (name === 'archive' && picked.length) {
			const top = picked[0].path.includes('/') ? picked[0].path.split('/')[0] : picked.length === 1 ? picked[0].path.replace(/\.[^.]+$/, '') : '';
			if (top) name = top;
		}
		lastSize = null;
	}

	async function pack() {
		packError = '';
		packing = true;
		await new Promise((r) => setTimeout(r, 30));
		try {
			const entries: FileEntry[] = await Promise.all(
				items.map(async (i) => ({ name: i.path, data: new Uint8Array(await i.file.arrayBuffer()), mtime: i.file.lastModified }))
			);
			const out = makeArchive(entries, kind, compressible ? level : 0);
			lastSize = out.length;
			const base = (name.trim() || 'archive').replace(/[\\/:*?"<>|]+/g, '-');
			const fileName = kind === 'gz' ? `${items[0].path.split('/').pop()}.gz` : base + archiveExt[kind];
			const type = kind === 'zip' ? 'application/zip' : kind === 'tar' ? 'application/x-tar' : 'application/gzip';
			download(fileName, new Blob([out as Uint8Array<ArrayBuffer>], { type }));
		} catch (e) {
			packError = e instanceof Error ? e.message : String(e);
		} finally {
			packing = false;
		}
	}

	let opened = $state<(ArchiveListing & { source: string; size: number }) | null>(null);
	let openError = $state('');
	let opening = $state(false);
	let filter = $state('');
	let selected = $state<string | null>(null);
	let previewUrl = $state<string | null>(null);

	const shown = $derived.by(() => {
		if (!opened) return [];
		const q = filter.trim().toLowerCase();
		return opened.files.filter((f) => !q || f.name.toLowerCase().includes(q));
	});
	const unpacked = $derived(opened ? opened.files.reduce((n, f) => n + f.data.length, 0) : 0);

	async function openFile(picked: PickedFile[]) {
		const p = picked[0];
		if (!p) return;
		openError = '';
		opening = true;
		selected = null;
		filter = '';
		await new Promise((r) => setTimeout(r, 30));
		try {
			const bytes = new Uint8Array(await p.file.arrayBuffer());
			opened = { ...openArchive(bytes, p.file.name), source: p.file.name, size: p.file.size };
		} catch (e) {
			opened = null;
			openError = e instanceof Error ? e.message : String(e);
		} finally {
			opening = false;
		}
	}

	const leaf = (path: string) => path.split('/').pop() ?? path;
	const folder = (path: string) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '');
	const imageTypes: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon' };
	const ext = (path: string) => path.split('.').pop()?.toLowerCase() ?? '';

	const current = $derived(opened?.files.find((f) => f.name === selected) ?? null);
	const preview = $derived.by(() => {
		if (!current) return null;
		const type = imageTypes[ext(current.name)];
		if (type) return { kind: 'image' as const, type };
		const head = current.data.subarray(0, 200_000);
		if (head.includes(0)) return { kind: 'binary' as const };
		try {
			const text = new TextDecoder('utf-8', { fatal: true }).decode(head);
			return { kind: 'text' as const, text, cut: current.data.length > head.length };
		} catch {
			return { kind: 'binary' as const };
		}
	});

	$effect(() => {
		const f = current;
		const p = preview;
		if (!f || p?.kind !== 'image') return;
		const url = URL.createObjectURL(new Blob([f.data as Uint8Array<ArrayBuffer>], { type: p.type }));
		previewUrl = url;
		return () => {
			URL.revokeObjectURL(url);
			previewUrl = null;
		};
	});

	function save(f: FileEntry) {
		download(leaf(f.name), new Blob([f.data as Uint8Array<ArrayBuffer>]), 'application/octet-stream');
	}

	function saveAllAsZip() {
		if (!opened) return;
		const zip = makeArchive(opened.files, 'zip', 6);
		const base = opened.source.replace(/\.(zip|tar\.gz|tgz|tar|gz)$/i, '') || 'files';
		download(`${base}.zip`, new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }));
	}

	onMount(() => () => previewUrl && URL.revokeObjectURL(previewUrl));
</script>

<div class="toolbar">
	<Segmented
		label="What to do"
		bind:value={mode}
		options={[
			{ value: 'create', label: 'Create an archive' },
			{ value: 'open', label: 'Open an archive' }
		]}
	/>
</div>

{#if mode === 'create'}
	<FileDrop
		multiple
		folders
		onfiles={add}
		compact={items.length > 0}
		title={items.length ? 'Add more files' : 'Choose files, drop them or a folder here, or paste'}
		hint="Folders keep their structure inside the archive. Nothing is uploaded; the archive is built in this tab."
	/>

	{#if items.length}
		<div class="opts">
			<div class="field name">
				<label class="field-label" for="ar-name">Archive name</label>
				<input id="ar-name" class="input" bind:value={name} disabled={kind === 'gz'} spellcheck="false" autocomplete="off" />
			</div>
			<div class="field">
				<label class="field-label" for="ar-kind">Format</label>
				<Dropdown
					id="ar-kind"
					variant="field"
					label="Format"
					bind:value={kind}
					options={[
						{ value: 'zip', label: '.zip', note: 'Opens everywhere, including Windows and macOS' },
						{ value: 'tar.gz', label: '.tar.gz', note: 'Common on Linux; smaller for many small files' },
						{ value: 'tar', label: '.tar', note: 'Bundled but not compressed' },
						...(items.length === 1 ? [{ value: 'gz' as ArchiveKind, label: '.gz', note: 'One file, compressed' }] : [])
					]}
				/>
			</div>
			<div class="field">
				<label class="field-label" for="ar-level">Compression</label>
				<Dropdown
					id="ar-level"
					variant="field"
					label="Compression"
					disabled={!compressible}
					bind:value={level}
					options={[
						{ value: 0, label: 'None', note: 'Fastest; good for photos, video and zips' },
						{ value: 1, label: 'Fast' },
						{ value: 6, label: 'Normal' },
						{ value: 9, label: 'Smallest', note: 'Slowest' }
					]}
				/>
			</div>
			<button type="button" class="btn primary go" onclick={pack} disabled={packing}>
				{packing ? 'Packing…' : `Download ${kind === 'gz' ? '.gz' : archiveExt[kind]}`}
			</button>
		</div>
		{#if packError}<p class="notice is-error" role="alert">{packError}</p>{/if}

		<section class="card" aria-labelledby="ar-files">
			<div class="card-head">
				<h2 class="card-title" id="ar-files">Files</h2>
				<span class="hint">
					{items.length} {items.length === 1 ? 'file' : 'files'}, {formatBytes(total)}{lastSize !== null ? ` → ${formatBytes(lastSize)}` : ''}
				</span>
				<div class="card-actions">
					<button type="button" class="btn quiet" onclick={() => ((items = []), (lastSize = null), (name = 'archive'))}>Clear</button>
				</div>
			</div>
			<ul class="list">
				{#each items as i (i.id)}
					<li>
						<span class="path"><span class="dir">{folder(i.path)}</span>{leaf(i.path)}</span>
						<span class="size">{formatBytes(i.file.size)}</span>
						<button type="button" class="btn quiet sm" onclick={() => ((items = items.filter((x) => x.id !== i.id)), (lastSize = null))} aria-label="Remove {i.path}">✕</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{:else}
	<FileDrop
		onfiles={openFile}
		accept=".zip,.tar,.gz,.tgz,application/zip,application/gzip,application/x-tar"
		compact={!!opened}
		title={opened ? 'Open another archive' : 'Choose a .zip, .tar, .tar.gz or .gz file, or drop it here'}
		hint="The archive is read in this tab. Files inside can be previewed and saved one by one."
	/>
	{#if opening}<p class="hint-line">Reading…</p>{/if}
	{#if openError}<p class="notice is-error" role="alert">{openError}</p>{/if}

	{#if opened}
		<div class="split">
			<section class="card" aria-labelledby="ar-inside">
				<div class="card-head">
					<h2 class="card-title" id="ar-inside">{opened.source}</h2>
					<span class="hint">
						{opened.kind}, {opened.files.length} {opened.files.length === 1 ? 'file' : 'files'}, {formatBytes(opened.size)} → {formatBytes(unpacked)}
					</span>
					<div class="card-actions">
						{#if opened.kind !== 'zip' && opened.files.length > 1}
							<button type="button" class="btn quiet" onclick={saveAllAsZip}>Save all as .zip</button>
						{/if}
					</div>
				</div>
				{#if opened.files.length > 8}
					<div class="find">
						<input class="input" type="search" bind:value={filter} placeholder="Filter by name" aria-label="Filter files" autocomplete="off" spellcheck="false" />
					</div>
				{/if}
				{#if opened.skipped}
					<p class="skipped">{opened.skipped} {opened.skipped === 1 ? 'entry was' : 'entries were'} skipped (links or special files).</p>
				{/if}
				<ul class="list pick">
					{#each shown as f (f.name)}
						<li class:on={selected === f.name}>
							<button type="button" class="row" onclick={() => (selected = f.name)}>
								<span class="path"><span class="dir">{folder(f.name)}</span>{leaf(f.name)}</span>
								<span class="size">{formatBytes(f.data.length)}</span>
							</button>
							<button type="button" class="btn quiet sm" onclick={() => save(f)} aria-label="Save {f.name}" title="Save this file">
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
							</button>
						</li>
					{:else}
						<li class="none">{opened.files.length ? `Nothing matches “${filter.trim()}”.` : 'This archive is empty.'}</li>
					{/each}
				</ul>
			</section>

			<section class="card preview-card" aria-labelledby="ar-prev">
				<div class="card-head">
					<h2 class="card-title" id="ar-prev">{current ? leaf(current.name) : 'Preview'}</h2>
					{#if current}
						<div class="card-actions">
							<button type="button" class="btn" onclick={() => current && save(current)}>Save</button>
						</div>
					{/if}
				</div>
				<div class="preview">
					{#if !current}
						<p class="empty">Pick a file on the left to look inside it.</p>
					{:else if preview?.kind === 'image' && previewUrl}
						<img src={previewUrl} alt={current.name} />
					{:else if preview?.kind === 'text'}
						<pre>{preview.text}</pre>
						{#if preview.cut}<p class="cut">Showing the first 200 KB.</p>{/if}
					{:else}
						<p class="empty">No preview for this kind of file. Save it to open it in another app.</p>
					{/if}
				</div>
			</section>
		</div>
	{/if}
{/if}

<div class="notes">
	<p>
		Creating: zip is the safe choice when you don’t know what the other person uses. tar.gz usually comes out a little smaller
		when there are many small text files, because it compresses them as one stream. Photos, videos and existing archives are
		already compressed, so “None” packs them just as small and much faster.
	</p>
	<p>
		Opening: zip files that use “stored” or “deflate” (nearly all of them) are supported, and so are tar, tar.gz/.tgz and single
		.gz files. Password-protected zips, RAR and 7z aren’t. Paths that try to climb out of the archive (like <code>../</code>) are
		cleaned, and links inside tar files are skipped.
	</p>
	<p>
		Everything is read and built in memory, so very large archives (well over a gigabyte) can run out of memory, especially on
		phones.
	</p>
</div>

<style>
	.opts {
		display: flex;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 14px 18px;
		margin: 20px 0;
	}
	.opts .field {
		width: 210px;
	}
	.opts .name {
		flex: 1;
		min-width: 200px;
		max-width: 360px;
	}
	.go {
		margin-left: auto;
		height: 40px;
	}
	.list {
		max-height: 520px;
		margin: 0;
		padding: 6px 0;
		overflow-y: auto;
		list-style: none;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 40px;
		padding: 0 14px 0 20px;
	}
	.list.pick li {
		padding: 0 12px 0 8px;
	}
	.list li.on {
		background: var(--well);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex: 1;
		min-width: 0;
		height: 40px;
		padding: 0 12px;
		border: 0;
		background: none;
		font: inherit;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}
	.path {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-family: var(--font-mono);
		font-size: 13.5px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dir {
		color: var(--faint);
	}
	.size {
		font-size: 13px;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.btn.sm svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.none {
		justify-content: center;
		padding: 24px !important;
		font-size: 14px;
		color: var(--muted);
	}
	.find {
		padding: 12px 20px 4px;
	}
	.skipped {
		margin: 10px 20px 0;
		font-size: 13px;
		color: var(--muted);
	}
	.hint-line {
		margin: 14px 2px 0;
		font-size: 14px;
		color: var(--muted);
	}
	.notice {
		margin-top: 16px;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
		margin-top: 20px;
	}
	.split > .card {
		display: flex;
		flex-direction: column;
		min-height: 420px;
	}
	.preview {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: 16px 20px 20px;
	}
	.preview img {
		max-width: 100%;
		max-height: 520px;
		margin: auto;
		object-fit: contain;
	}
	pre {
		flex: 1;
		max-height: 520px;
		margin: 0;
		overflow: auto;
		font-family: var(--font-mono);
		font-size: 13px;
		line-height: 1.6;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.empty {
		margin: auto;
		font-size: 14px;
		color: var(--muted);
		text-align: center;
	}
	.cut {
		margin: 10px 0 0;
		font-size: 12.5px;
		color: var(--faint);
	}
	.card-head .card-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@media (max-width: 900px) {
		.split {
			grid-template-columns: 1fr;
		}
		.go {
			margin-left: 0;
		}
	}
</style>
