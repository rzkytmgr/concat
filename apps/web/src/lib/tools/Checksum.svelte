<script lang="ts">
	import { checksumAlgorithms, createHasher, guessHashAlgorithm, type ChecksumAlgorithm } from '@concat/core';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import { formatBytes } from '#lib/image/client.js';

	type Row = { id: number; name: string; size: number; done: number; hashes: Partial<Record<ChecksumAlgorithm, string>>; error: string; running: boolean };

	let chosen = $state<Record<ChecksumAlgorithm, boolean>>({ MD5: false, 'SHA-1': false, 'SHA-256': true, 'SHA-384': false, 'SHA-512': false, 'SHA3-256': false, BLAKE3: false, CRC32: false });
	let rows = $state<Row[]>([]);
	let expected = $state('');
	let seq = 0;
	let files = new Map<number, File>();

	const algs = $derived(checksumAlgorithms.filter((a) => chosen[a]));
	const want = $derived(expected.trim().toLowerCase().replace(/^[a-z0-9-]+[:=]\s*/i, '').replace(/\s+/g, ''));
	const wantAlgs = $derived(guessHashAlgorithm(want));

	async function hashFile(row: Row, file: File, list: ChecksumAlgorithm[]) {
		const hashers = list.map((a) => [a, createHasher(a)] as const);
		const r = rows.find((x) => x.id === row.id);
		if (!r) return;
		r.running = true;
		r.done = 0;
		r.error = '';
		r.hashes = {};
		try {
			const reader = file.stream().getReader();
			let last = performance.now();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				for (const [, h] of hashers) h.update(value);
				r.done += value.length;
				if (performance.now() - last > 40) {
					last = performance.now();
					await new Promise((res) => setTimeout(res, 0));
				}
			}
			r.hashes = Object.fromEntries(hashers.map(([a, h]) => [a, h.digest()]));
		} catch (e) {
			r.error = (e as Error).message || 'The file could not be read.';
		} finally {
			r.running = false;
		}
	}

	function add(picked: PickedFile[]) {
		for (const p of picked) {
			const row: Row = { id: ++seq, name: p.path || p.file.name, size: p.file.size, done: 0, hashes: {}, error: '', running: false };
			files.set(row.id, p.file);
			rows.push(row);
			void hashFile(row, p.file, algs);
		}
	}

	function rehash() {
		for (const r of rows) {
			const f = files.get(r.id);
			if (f) void hashFile(r, f, algs);
		}
	}

	function remove(id: number) {
		rows = rows.filter((r) => r.id !== id);
		files.delete(id);
	}

	function toggle(a: ChecksumAlgorithm) {
		chosen[a] = !chosen[a];
		if (!algs.length) chosen['SHA-256'] = true;
		rehash();
	}

	const matchIn = (r: Row) => (want ? Object.entries(r.hashes).find(([, h]) => h === want)?.[0] : undefined);
	const anyMatch = $derived(!!want && rows.some((r) => matchIn(r)));
	const allText = $derived(
		rows
			.filter((r) => Object.keys(r.hashes).length)
			.map((r) => algs.filter((a) => r.hashes[a]).map((a) => `${r.hashes[a]}  ${r.name}${algs.length > 1 ? `  (${a})` : ''}`).join('\n'))
			.join('\n')
	);
</script>

<div class="algs" role="group" aria-label="Algorithms">
	{#each checksumAlgorithms as a (a)}
		<label class="alg" class:on={chosen[a]}>
			<input type="checkbox" checked={chosen[a]} onchange={() => toggle(a)} />
			{a}
		</label>
	{/each}
</div>

<FileDrop multiple onfiles={add} compact={rows.length > 0} title={rows.length ? 'Add more files' : 'Choose files, drop them here, or paste'} hint="Files are read in this tab and never uploaded, so even large downloads can be checked." />

<div class="expect">
	<label class="field-label" for="ck-expect">Expected hash (optional)</label>
	<input
		id="ck-expect"
		class="input is-data"
		bind:value={expected}
		placeholder="Paste the checksum from the download page to compare"
		spellcheck="false"
		autocomplete="off"
	/>
	{#if want}
		<p class="verdict" class:ok={anyMatch} class:bad={!anyMatch && rows.some((r) => Object.keys(r.hashes).length)}>
			{#if anyMatch}
				Match: the file is identical to the one the hash was made from.
			{:else if !rows.length}
				{wantAlgs.length ? `Looks like ${wantAlgs.join(' or ')}. Add a file to compare.` : 'That doesn’t look like a hex hash.'}
			{:else if wantAlgs.length && !wantAlgs.some((a) => chosen[a])}
				This looks like {wantAlgs.join(' or ')}, which isn’t selected above.
			{:else if rows.some((r) => r.running)}
				Hashing…
			{:else}
				No match. The file differs from the one the hash was made from, or the hash is for another file.
			{/if}
		</p>
	{/if}
</div>

{#if rows.length}
	<section class="card" aria-labelledby="ck-res">
		<div class="card-head">
			<h2 class="card-title" id="ck-res">Checksums</h2>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => ((rows = []), files.clear())}>Clear</button>
				<CopyButton value={allText} label="Copy all" />
			</div>
		</div>
		<ul class="files">
			{#each rows as r (r.id)}
				{@const m = matchIn(r)}
				<li class:match={!!m}>
					<div class="top">
						<strong class="name">{r.name}</strong>
						<span class="size">{formatBytes(r.size)}</span>
						<button type="button" class="btn quiet x" onclick={() => remove(r.id)} aria-label="Remove {r.name}">✕</button>
					</div>
					{#if r.error}
						<p class="notice is-error">{r.error}</p>
					{:else if r.running}
						<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={r.size ? Math.round((r.done / r.size) * 100) : 0}>
							<span style:width="{r.size ? (r.done / r.size) * 100 : 0}%"></span>
						</div>
					{:else}
						<dl>
							{#each algs as a (a)}
								{#if r.hashes[a]}
									<dt>{a}</dt>
									<dd class:hit={m === a}><code>{r.hashes[a]}</code><CopyButton value={r.hashes[a] ?? ''} label="Copy {a}" compact /></dd>
								{/if}
							{/each}
						</dl>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="notes">
	<p>
		A checksum is a fingerprint of a file’s bytes. If the one you compute matches the one published next to a download, the
		file arrived complete and unchanged. Use SHA-256 or stronger when the point is security: MD5 and SHA-1 can be forged on
		purpose and only show accidental damage, and CRC32 is just a quick error check.
	</p>
	<p>
		Files are read in pieces, so several gigabytes work without loading them into memory at once; the tab may feel busy
		while it hashes. The expected value can be pasted with or without spaces, in upper or lower case, or with a prefix like
		<code>sha256:</code>. “Copy all” gives lines in the <code>sha256sum</code> format.
	</p>
</div>

<style>
	.algs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 18px;
	}
	.alg {
		display: inline-flex;
		align-items: center;
		padding: 6px 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}
	.alg input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.alg.on {
		border-color: var(--text);
		background: var(--text);
		color: var(--canvas);
	}
	.alg:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.expect {
		margin: 20px 0;
	}
	.verdict {
		margin: 10px 0 0;
		font-size: 14px;
		color: var(--muted);
	}
	.verdict.ok {
		color: var(--syn-string);
		font-weight: 600;
	}
	.verdict.bad {
		color: var(--danger);
	}
	.files {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.files li {
		padding: 14px 24px;
		border-top: 1px solid var(--line);
	}
	.files li:first-child {
		border-top: 0;
	}
	.files li.match {
		background: var(--diff-add);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
	}
	.size {
		font-size: 13px;
		color: var(--faint);
	}
	.x {
		width: 30px;
		height: 30px;
		padding: 0;
	}
	.bar {
		height: 6px;
		margin-top: 10px;
		border-radius: 3px;
		background: var(--well);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 6px 14px;
		margin: 10px 0 0;
		align-items: center;
	}
	dt {
		font-size: 12.5px;
		color: var(--muted);
	}
	dd {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}
	dd code {
		flex: 1;
		min-width: 0;
		font-size: 13px;
		word-break: break-all;
	}
	dd.hit code {
		color: var(--syn-string);
		font-weight: 700;
	}
</style>
