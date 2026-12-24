<script lang="ts">
	import { onMount } from 'svelte';
	import { zipSync } from 'fflate';
	import { formatLabel, type ImageFormat } from '@concat/core';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import EncodeFields from '#lib/components/EncodeFields.svelte';
	import { download } from '#lib/download.js';
	import { decodeImage, resizeImage, readFile, formatBytes, baseName } from '#lib/image/client.js';
	import { blobOf, defaultOptions, displayable, finish, resolve, type OutChoice } from '#lib/image/pipeline.js';
	import { outInfo, type EncodeOptions, type OutFormat } from '#lib/image/types.js';
	import type { PixelCompare } from '@concat/core';
	import { sampleFile } from '#lib/image/sample.js';

	interface Job {
		id: number;
		file: File;
		status: 'queued' | 'working' | 'done' | 'error';
		from?: ImageFormat;
		size?: string;
		out?: { bytes: Uint8Array<ArrayBuffer>; format: OutFormat; url: string; check: PixelCompare | null; size: string };
		original?: string;
		error?: string;
	}

	let jobs = $state<Job[]>([]);
	let choice = $state<OutChoice>('same');
	let options = $state<EncodeOptions>({ ...defaultOptions(), quality: 80 });
	let maxSide = $state<number | null>(null);
	let keepIcc = $state(true);
	let keepExif = $state(false);
	let running = $state(false);
	let selected = $state<number | null>(null);
	let showOriginal = $state(false);
	let nextId = 1;

	const settingsKey = $derived(JSON.stringify([choice, options, maxSide, keepIcc, keepExif]));
	let doneKey = $state('');
	const stale = $derived(jobs.some((j) => j.status === 'done') && doneKey !== settingsKey);

	function add(files: File[]) {
		for (const file of files) jobs.push({ id: nextId++, file, status: 'queued' });
		selected ??= jobs[0]?.id ?? null;
		run();
	}

	async function run() {
		if (running) return;
		running = true;
		const key = settingsKey;
		for (const job of jobs) {
			if (job.status === 'done' && doneKey === key) continue;
			if (job.status === 'error' && job.from === undefined) continue;
			job.status = 'working';
			job.error = undefined;
			try {
				const bytes = await readFile(job.file);
				const src = await decodeImage(bytes);
				job.from = src.format;
				job.size = `${src.width} × ${src.height}`;
				if (displayable(src.format) && !job.original) job.original = URL.createObjectURL(job.file);
				let pixels = { width: src.width, height: src.height, data: src.data };
				const longest = Math.max(src.width, src.height);
				if (maxSide && maxSide > 0 && longest > maxSide) {
					const k = maxSide / longest;
					pixels = await resizeImage(pixels, Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k)));
				}
				const o = resolve(choice, src.format, $state.snapshot(options));
				const enc = await finish(src, pixels, o, { keepIcc, keepExif });
				if (job.out) URL.revokeObjectURL(job.out.url);
				job.out = { bytes: enc.bytes, format: o.format, url: URL.createObjectURL(blobOf(enc.bytes, o.format)), check: enc.check, size: `${pixels.width} × ${pixels.height}` };
				job.status = 'done';
			} catch (e) {
				job.status = 'error';
				job.error = e instanceof Error ? e.message : String(e);
			}
		}
		doneKey = key;
		running = false;
		if (doneKey !== settingsKey && jobs.some((j) => j.status === 'done')) return;
	}

	const outName = (j: Job) => `${baseName(j.file.name)}.${outInfo[j.out!.format].ext}`;

	function remove(id: number) {
		const j = jobs.find((x) => x.id === id);
		if (j?.out) URL.revokeObjectURL(j.out.url);
		if (j?.original) URL.revokeObjectURL(j.original);
		jobs = jobs.filter((x) => x.id !== id);
		if (selected === id) selected = jobs[0]?.id ?? null;
	}

	function zipAll() {
		const files: Record<string, [Uint8Array, { level: 0 }]> = {};
		for (const j of jobs) {
			if (!j.out) continue;
			let name = outName(j);
			for (let n = 2; files[name]; n++) name = `${baseName(j.file.name)}-${n}.${outInfo[j.out.format].ext}`;
			files[name] = [j.out.bytes, { level: 0 }];
		}
		download('images.zip', new Blob([zipSync(files)], { type: 'application/zip' }));
	}

	onMount(() => () => jobs.forEach((j) => (j.out && URL.revokeObjectURL(j.out.url), j.original && URL.revokeObjectURL(j.original))));

	const totals = $derived.by(() => {
		const done = jobs.filter((j) => j.out);
		const before = done.reduce((n, j) => n + j.file.size, 0);
		const after = done.reduce((n, j) => n + j.out!.bytes.length, 0);
		return { count: done.length, before, after };
	});
	const change = (before: number, after: number) => {
		const p = Math.round((1 - after / before) * 100);
		return p >= 0 ? `${p}% smaller` : `${-p}% larger`;
	};
	const current = $derived(jobs.find((j) => j.id === selected));
	let stageWidth = $state(0);
	let stageHeight = $state(0);

	async function sample() {
		add([await sampleFile()]);
	}
	function clearAll() {
		for (const j of jobs) {
			if (j.out) URL.revokeObjectURL(j.out.url);
			if (j.original) URL.revokeObjectURL(j.original);
		}
		jobs = [];
		selected = null;
	}
	// One finished file downloads as itself; several go into a zip.
	function save() {
		const done = jobs.filter((j) => j.out);
		if (done.length === 1) download(outName(done[0]), blobOf(done[0].out!.bytes, done[0].out!.format));
		else if (done.length > 1) zipAll();
	}
	const working = $derived(jobs.filter((j) => j.status === 'working' || j.status === 'queued').length);
	const failed = $derived(jobs.filter((j) => j.status === 'error').length);
</script>

<CanvasWorkspace
	id="convert"
	name="Image converter"
	multiple
	loaded={jobs.length > 0}
	onfiles={add}
	onsample={sample}
	onsave={save}
	saveDisabled={!totals.count || running}
	saveTitle={totals.count > 1 ? `Download all ${totals.count} files as images.zip (Ctrl+S)` : 'Download the converted file (Ctrl+S)'}
	openTitle="Add images (Ctrl+O)"
	emptyTitle="Choose images, drop them here, or paste"
	emptyHint="Convert or shrink several at once. They stay in this tab and are never uploaded."
	sideWidth={360}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet actions()}
		<button
			type="button"
			class="ws-mb"
			disabled={!current?.original || !current?.out}
			onpointerdown={() => (showOriginal = true)}
			onpointerup={() => (showOriginal = false)}
			onpointerleave={() => (showOriginal = false)}
			onkeydown={(e) => e.key === ' ' && (showOriginal = true)}
			onkeyup={() => (showOriginal = false)}
			title="Hold to see the original in place of the result"
		>
			Hold for original
		</button>
		<button type="button" class="ws-mb" onclick={clearAll} disabled={running} title="Remove every file">Clear</button>
	{/snippet}

	{#snippet stage()}
		{#if current?.out}
			<div class="preview">
				<img
					src={showOriginal && current.original ? current.original : current.out.url}
					alt="{showOriginal ? 'Original' : 'Result'}: {current.file.name}"
					style:max-width="{stageWidth}px"
					style:max-height="{stageHeight}px"
				/>
				<span class="tag">{showOriginal ? 'Original' : 'Result'} · {current.file.name}</span>
			</div>
		{:else if current?.status === 'error'}
			<p class="stage-msg err">{current.error}</p>
		{:else}
			<p class="stage-msg"><span class="spin" aria-hidden="true"></span> Converting…</p>
		{/if}
	{/snippet}

	{#snippet side()}
		<section class="side-section files-sec" aria-labelledby="is-files">
			<div class="sec-head">
				<h2 id="is-files">Files <span class="dim">{jobs.length}</span></h2>
				<button type="button" class="ws-link" onclick={zipAll} disabled={totals.count < 2 || running}>Download all (.zip)</button>
			</div>
			<ul class="files">
			{#each jobs as j (j.id)}
				<li class:on={selected === j.id}>
					<button type="button" class="pick" onclick={() => (selected = j.id)} aria-label="Preview {j.file.name}">
						{#if j.out}<img src={j.out.url} alt="" />{:else}<span class="ph"></span>{/if}
					</button>
					<div class="info">
						<strong>{j.file.name}</strong>
						<span>
							{j.from ? formatLabel[j.from] : '…'}
							{j.size ? `· ${j.size}` : ''} · {formatBytes(j.file.size)}
							{#if j.out}
								→ {outInfo[j.out.format].label}{j.out.size !== j.size ? ` · ${j.out.size}` : ''} · <b>{formatBytes(j.out.bytes.length)}</b>
								<em class:worse={j.out.bytes.length > j.file.size}>{change(j.file.size, j.out.bytes.length)}</em>
							{/if}
						</span>
						{#if j.status === 'error'}<span class="err">{j.error}</span>{/if}
						{#if j.out?.check}
							<span class="check" class:bad={!j.out.check.identical && j.out.check.different !== j.out.check.hiddenOnly}>
								{j.out.check.identical
									? 'Verified: every pixel identical to the decoded original'
									: j.out.check.different === j.out.check.hiddenOnly
										? `Verified: visible pixels identical (${j.out.check.hiddenOnly} fully transparent pixels changed hidden colour)`
										: `${j.out.check.different.toLocaleString()} pixels differ (max ${j.out.check.maxDelta})`}
							</span>
						{/if}
					</div>
					<div class="row-actions">
						{#if j.status === 'working'}<span class="spin" aria-label="Working"></span>{/if}
						{#if j.out}
							<button type="button" class="icon" onclick={() => download(outName(j), blobOf(j.out!.bytes, j.out!.format))} title="Download {outName(j)}" aria-label="Download {outName(j)}">
								<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
							</button>
						{/if}
						<button type="button" class="icon" onclick={() => remove(j.id)} title="Remove" aria-label="Remove {j.file.name}">✕</button>
					</div>
				</li>
			{/each}
		</ul>
		</section>
		<section class="side-section" aria-labelledby="is-opts">
			<h2 id="is-opts">Settings</h2>
			<EncodeFields bind:choice bind:options allowSame idPrefix="is" />
			<label class="side-field">
				<span>Longest side, at most (px)</span>
				<input
					id="is-max"
					class="ws-input"
					type="number"
					min="16"
					placeholder="Keep the original size"
					value={maxSide ?? ''}
					oninput={(e) => (maxSide = e.currentTarget.value ? Number(e.currentTarget.value) : null)}
				/>
				<small>Bigger images are scaled down (Lanczos). Smaller ones are never enlarged.</small>
			</label>
			<label class="switch"><input type="checkbox" bind:checked={keepIcc} /> Keep the colour profile</label>
			<label class="switch"><input type="checkbox" bind:checked={keepExif} /> Keep EXIF (camera, date), without GPS</label>
			<button type="button" class="btn primary apply" onclick={run} disabled={!jobs.length || running || !stale}>
				{running ? 'Working…' : stale ? 'Apply new settings' : 'Up to date'}
			</button>
		</section>
	{/snippet}

	{#snippet status()}
		{#if jobs.length}
			<span class="ws-state" class:ok={!working && !failed} class:bad={!!failed}>
				<span class="ws-dot" aria-hidden="true"></span>
				{working ? `Converting ${working} of ${jobs.length}` : `${totals.count} of ${jobs.length} ${jobs.length === 1 ? 'file' : 'files'} done`}{failed ? ` · ${failed} failed` : ''}
			</span>
			{#if totals.count}
				<span class="ws-counts">{formatBytes(totals.before)} → {formatBytes(totals.after)}</span>
				<span class="ws-extra">{change(totals.before, totals.after)}</span>
			{/if}
			{#if stale && !running}<span class="ws-note">Settings changed: apply them to update the files</span>{/if}
		{:else}
			<span>No images open</span>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Keep “Same as original” to make files smaller in their own format, or pick another format to convert. JPEG, WebP and AVIF get smaller by throwing away detail you mostly can’t see; the quality slider sets how much.
			PNG stays lossless, so it only shrinks as far as smarter packing allows; for photos saved as PNG, switching to
			WebP or AVIF usually cuts the size by far more. Scaling down a large photo is often the biggest saving of all.
	</p>
	<p>
			Opens JPEG, PNG, WebP, AVIF, HEIC/HEIF (iPhone photos), BMP and ICO, and saves JPEG, WebP, AVIF or PNG. PNG and
			lossless WebP/AVIF keep every pixel; the result is decoded again and compared with the original, and the file
			list shows what that check found. JPEG and lossy WebP/AVIF always change pixels a little, by design.
	</p>
	<p>
		Everything runs in a background worker with WebAssembly codecs (MozJPEG, libwebp, libavif, oxipng, libheif), not
		through the browser’s canvas, so results are the same in every browser and colours aren’t altered by privacy
		protections. A codec is downloaded the first time you use it; AVIF and HEIC are the largest at 1–3 MB.
	</p>
	<p>
		The EXIF orientation is applied to the pixels, so photos come out upright. Metadata is removed unless you keep it;
		kept EXIF never includes the GPS location. AVIF output doesn’t carry the colour profile. 16-bit images are reduced
		to 8 bits per channel, and animated images aren’t supported.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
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
	.dim {
		margin-left: 4px;
		font-family: var(--font-mono);
		font-weight: 400;
		color: var(--faint);
	}
	.files-sec {
		gap: 8px;
	}
	.files {
		margin: 0 -20px;
		padding: 0;
		list-style: none;
	}
	.files li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 12px 8px 20px;
	}
	.files li.on {
		background: var(--well);
	}
	.pick {
		flex: none;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: repeating-conic-gradient(var(--hover) 0 25%, var(--card) 0 50%) 0 0 / 12px 12px;
		overflow: hidden;
		cursor: pointer;
	}
	.pick img,
	.ph {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-size: 12px;
		line-height: 1.45;
		color: var(--muted);
	}
	.info strong {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.info b {
		color: var(--text);
		font-weight: 600;
	}
	em {
		font-style: normal;
		color: var(--success);
	}
	em.worse,
	.err,
	.check.bad {
		color: var(--danger);
	}
	.check {
		color: var(--success);
	}
	.row-actions {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.icon {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font: inherit;
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}
	.icon:hover {
		background: var(--hover-soft);
		color: var(--text);
	}
	.icon svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field small {
		font-size: 12px;
		color: var(--faint);
	}
	.switch {
		font-size: 13.5px;
	}
	.apply {
		justify-content: center;
	}
	.stage-msg {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font-size: 14px;
		color: var(--muted);
	}
	.stage-msg.err {
		color: var(--danger);
	}
	.spin {
		width: 16px;
		height: 16px;
		border: 2px solid var(--line-strong);
		border-top-color: var(--text);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.preview {
		position: relative;
		line-height: 0;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.preview img {
		display: block;
		object-fit: contain;
	}
	.tag {
		position: absolute;
		top: 12px;
		left: 12px;
		padding: 3px 8px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.6);
		color: #fff;
		font-size: 12px;
		line-height: 1.4;
	}
</style>
