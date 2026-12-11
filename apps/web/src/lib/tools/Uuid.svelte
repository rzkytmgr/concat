<script lang="ts">
	import { inspectUuid, uuidV4, uuidV7 } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let version = $state<'v4' | 'v7'>('v7');
	let count = $state(5);
	let uppercase = $state(false);
	let hyphens = $state(true);
	let ids = $state<string[]>([]);

	const MAX = 500;

	function generate() {
		const n = Math.min(MAX, Math.max(1, Math.floor(count) || 1));
		const make = version === 'v4' ? uuidV4 : () => uuidV7();
		ids = Array.from({ length: n }, make);
	}

	$effect(() => {
		void version;
		void count;
		generate();
	});

	const shown = $derived(
		ids.map((id) => {
			const s = hyphens ? id : id.replace(/-/g, '');
			return uppercase ? s.toUpperCase() : s;
		})
	);
	const text = $derived(shown.join('\n'));

	let probe = $state('');
	const inspected = $derived.by(() => {
		if (!probe.trim()) return undefined;
		try {
			return { info: inspectUuid(probe), error: '' };
		} catch (e) {
			return { info: undefined, error: (e as Error).message };
		}
	});

	const versionNames: Record<number, string> = {
		1: 'Version 1, time and node',
		2: 'Version 2, DCE security',
		3: 'Version 3, name-based MD5',
		4: 'Version 4, random',
		5: 'Version 5, name-based SHA-1',
		6: 'Version 6, reordered time',
		7: 'Version 7, Unix time and random',
		8: 'Version 8, custom'
	};
</script>

<div class="toolbar">
	<Segmented
		label="Version"
		bind:value={version}
		options={[
			{ value: 'v7', label: 'Version 7' },
			{ value: 'v4', label: 'Version 4' }
		]}
	/>
	<label class="switch"><input type="checkbox" bind:checked={hyphens} /> Hyphens</label>
	<label class="switch"><input type="checkbox" bind:checked={uppercase} /> Uppercase</label>
</div>

<div class="layout">
	<div class="card">
		<div class="card-head">
			<div class="count">
				<label class="card-title" for="uuid-n">How many</label>
				<input id="uuid-n" class="input" type="number" min="1" max={MAX} bind:value={count} />
			</div>
			<div class="card-actions">
				<button type="button" class="btn" onclick={generate}>
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
					Regenerate
				</button>
				<CopyButton value={text} label="Copy all" />
			</div>
		</div>
		<textarea class="editor is-data" value={text} readonly spellcheck="false" aria-label="Generated UUIDs" rows={Math.min(14, Math.max(5, shown.length))}></textarea>
	</div>

	<section class="card" aria-labelledby="uuid-inspect">
		<div class="card-head">
			<h2 class="card-title" id="uuid-inspect">Inspect a UUID</h2>
			<span class="hint">Version, variant and embedded time</span>
		</div>
		<div class="card-body">
			<input
				class="input is-data"
				bind:value={probe}
				spellcheck="false"
				autocomplete="off"
				aria-label="UUID to inspect"
				placeholder="Paste a UUID, with or without hyphens or braces"
			/>
			{#if inspected?.error}
				<p class="bad" role="alert">{inspected.error}</p>
			{:else if inspected?.info}
				{@const info = inspected.info}
				<dl class="facts">
					<div><dt>Canonical</dt><dd class="mono">{info.canonical}</dd></div>
					<div>
						<dt>Version</dt>
						<dd>{info.special === 'nil' ? 'Nil UUID (all zeros)' : info.special === 'max' ? 'Max UUID (all ones)' : (versionNames[info.version] ?? `Version ${info.version}, not defined`)}</dd>
					</div>
					{#if !info.special}<div><dt>Variant</dt><dd>{info.variant}</dd></div>{/if}
					{#if info.timestamp}
						<div>
							<dt>Created</dt>
							<dd>
								{info.timestamp.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })}
								<span class="mono dim">{info.timestamp.toISOString()}</span>
							</dd>
						</div>
					{/if}
				</dl>
			{/if}
		</div>
	</section>
</div>

<div class="notes">
	<p>
		Version 7 starts with the creation time in milliseconds, so new IDs sort after old ones. That keeps database indexes
		tidy, which is why it's the default here. Use version 4 when the ID shouldn't reveal when it was made.
	</p>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.count {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.count .input {
		width: 96px;
		height: 34px;
	}
	.editor {
		min-height: 0;
		resize: none;
	}
	.facts {
		display: grid;
		gap: 12px;
		margin: 20px 0 0;
	}
	.facts > div {
		display: grid;
		grid-template-columns: 120px minmax(0, 1fr);
		gap: 16px;
	}
	dt {
		font-size: 14px;
		color: var(--faint);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.mono {
		font-family: var(--font-mono);
		font-size: 14px;
	}
	.dim {
		display: block;
		color: var(--faint);
		font-size: 13px;
	}
	.bad {
		margin: 12px 0 0;
		font-size: 14px;
		color: var(--danger);
	}
	@media (max-width: 640px) {
		.facts > div {
			grid-template-columns: 1fr;
			gap: 2px;
		}
	}
</style>
