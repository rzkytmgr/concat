<script lang="ts">
	import { generatePassword, passwordEntropy, type CharsetName } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';

	let length = $state(20);
	let use = $state<Record<CharsetName, boolean>>({ lower: true, upper: true, digits: true, symbols: true });
	let avoidAmbiguous = $state(false);

	const COUNT = 5;
	let results = $state<string[]>([]);
	let error = $state('');

	const setLabels: Record<CharsetName, string> = {
		lower: 'Lowercase a–z',
		upper: 'Uppercase A–Z',
		digits: 'Digits 0–9',
		symbols: 'Symbols !@#…'
	};

	const sets = $derived((Object.keys(use) as CharsetName[]).filter((k) => use[k]));
	const bits = $derived(passwordEntropy({ length, sets, avoidAmbiguous }));

	function generate() {
		try {
			error = '';
			results = Array.from({ length: COUNT }, () => generatePassword({ length, sets, avoidAmbiguous }));
		} catch (e) {
			results = [];
			error = (e as Error).message;
		}
	}

	$effect(() => {
		void [length, sets, avoidAmbiguous];
		generate();
	});

	const strength = $derived(
		bits >= 128 ? 'Very strong' : bits >= 80 ? 'Strong' : bits >= 60 ? 'Fair' : bits > 0 ? 'Weak' : ''
	);
</script>

<div class="layout">
	<div class="card">
		<div class="card-body">
				<div class="length">
					<label class="field-label" for="pw-len">Length</label>
					<input id="pw-len-range" type="range" min="6" max="128" bind:value={length} aria-label="Length" />
					<input id="pw-len" class="input num" type="number" min="4" max="256" bind:value={length} />
				</div>
				<div class="sets">
					{#each Object.keys(setLabels) as CharsetName[] as k (k)}
						<label class="switch"><input type="checkbox" bind:checked={use[k]} /> {setLabels[k]}</label>
					{/each}
					<label class="switch"><input type="checkbox" bind:checked={avoidAmbiguous} /> Skip look-alikes (I l 1 O 0 o)</label>
				</div>
		</div>
	</div>

	<section class="card" aria-labelledby="pw-out">
		<div class="card-head">
			<h2 class="card-title" id="pw-out">Passwords</h2>
			{#if strength}
				<span class="strength" data-level={strength}>{strength}, about {Math.floor(bits)} bits</span>
			{/if}
			<div class="card-actions">
				<button type="button" class="btn" onclick={generate}>
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
					Regenerate
				</button>
			</div>
		</div>
		{#if error}
			<p class="notice is-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				{error}
			</p>
		{:else}
			<ul>
				{#each results as r, i (i)}
					<li>
						<code>{r}</code>
						<CopyButton value={r} label="Copy" compact />
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

<div class="notes">
	<p>
		Characters are drawn with <code>crypto.getRandomValues</code> using rejection sampling, so every character in the pool
		is equally likely. When several kinds are selected, a password that misses one is thrown away and drawn again rather
		than patched, which would make some positions predictable.
	</p>
	<p>
		Need an API key or a random secret instead? The API keys &amp; tokens tool makes those, with prefixes and checksums.
	</p>
	<p>
		The bit count is length × log2(pool size), an upper bound for a password made this way. It says nothing about
		passwords people choose themselves.
	</p>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.length {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) 88px;
		align-items: center;
		gap: 20px;
	}
	.num {
		height: 36px;
	}
	.sets {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 28px;
		margin-top: 22px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}
	h2 {
		margin: 0;
	}
	.strength {
		font-size: 13px;
		color: var(--muted);
	}
	.strength[data-level='Weak'] {
		color: var(--danger);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 14px 16px 14px 24px;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	code {
		flex: 1;
		min-width: 0;
		font-family: var(--font-mono);
		font-size: 15px;
		line-height: 1.6;
		word-break: break-all;
		user-select: all;
	}
	@media (max-width: 640px) {
		.length {
			grid-template-columns: minmax(0, 1fr) 88px;
		}
		.length .field-label {
			grid-column: 1 / -1;
		}
		li {
			padding: 12px 12px 12px 18px;
		}
	}
</style>
