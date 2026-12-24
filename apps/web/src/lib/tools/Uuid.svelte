<script lang="ts">
	import { inspectUuid, uuidV4, uuidV7 } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';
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

<GeneratorWorkspace
	id="uuid"
	name="UUID generator"
	output={text}
	fileName="uuids.txt"
	outputLabel="UUIDs"
	okLabel="{shown.length} {version === 'v7' ? 'version 7' : 'version 4'} {shown.length === 1 ? 'UUID' : 'UUIDs'}"
	sideWidth={340}
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={generate} title="Make a new set">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
			Regenerate
		</button>
	{/snippet}

	{#snippet side()}
		<section class="side-section" aria-labelledby="uuid-gen">
			<h2 id="uuid-gen">Generate</h2>
			<Segmented
				label="Version"
				size="sm"
				block
				bind:value={version}
				options={[
					{ value: 'v7', label: 'Version 7' },
					{ value: 'v4', label: 'Version 4' }
				]}
			/>
			<label class="row-field"><span>How many</span><input id="uuid-n" class="ws-input" type="number" min="1" max={MAX} bind:value={count} /></label>
			<label class="switch"><input type="checkbox" bind:checked={hyphens} /> Hyphens</label>
			<label class="switch"><input type="checkbox" bind:checked={uppercase} /> Uppercase</label>
		</section>

		<section class="side-section" aria-labelledby="uuid-inspect">
			<h2 id="uuid-inspect">Inspect a UUID</h2>
			<input
				class="ws-input probe"
				bind:value={probe}
				spellcheck="false"
				autocomplete="off"
				aria-label="UUID to inspect"
				placeholder="Paste a UUID"
			/>
			{#if inspected?.error}
				<p class="bad" role="alert">{inspected.error}</p>
			{:else if inspected?.info}
				{@const info = inspected.info}
				<dl class="facts">
					<dt>Canonical</dt>
					<dd class="mono">{info.canonical}</dd>
					<dt>Version</dt>
					<dd>{info.special === 'nil' ? 'Nil UUID (all zeros)' : info.special === 'max' ? 'Max UUID (all ones)' : (versionNames[info.version] ?? `Version ${info.version}, not defined`)}</dd>
					{#if !info.special}<dt>Variant</dt><dd>{info.variant}</dd>{/if}
					{#if info.timestamp}
						<dt>Created</dt>
						<dd>
							{info.timestamp.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })}
							<span class="mono dim">{info.timestamp.toISOString()}</span>
						</dd>
					{/if}
				</dl>
			{:else}
				<p class="help">Shows the version, variant and, for versions 1, 6 and 7, when it was made. Braces and missing hyphens are fine.</p>
			{/if}
		</section>
	{/snippet}

	{#snippet notes()}
	<p>
		Version 7 starts with the creation time in milliseconds, so new IDs sort after old ones. That keeps database indexes
		tidy, which is why it's the default here. Use version 4 when the ID shouldn't reveal when it was made.
	</p>
	{/snippet}
</GeneratorWorkspace>

<style>
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.row-field {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
		color: var(--muted);
	}
	.row-field input {
		width: 96px;
	}
	.probe {
		width: 100%;
	}
	.facts {
		display: grid;
		grid-template-columns: 76px minmax(0, 1fr);
		gap: 8px 12px;
		margin: 0;
		font-size: 13px;
	}
	dt {
		color: var(--faint);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.mono {
		font-family: var(--font-mono);
		font-size: 12.5px;
	}
	.dim {
		display: block;
		color: var(--faint);
	}
	.bad {
		margin: 0;
		font-size: 13px;
		color: var(--danger);
	}
	.help {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
</style>
