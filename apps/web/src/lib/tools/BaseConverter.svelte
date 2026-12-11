<script lang="ts">
	import { bitLength, groupDigits, parseInteger } from '@concat/core';
	import ValueList from '#lib/components/ValueList.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';

	type From = 'auto' | '2' | '8' | '10' | '16' | 'other';

	const fromOptions: { value: From; label: string; note: string }[] = [
		{ value: 'auto', label: 'Auto', note: 'Detect from 0x, 0b or 0o, else decimal' },
		{ value: '2', label: 'Binary', note: 'Base 2' },
		{ value: '8', label: 'Octal', note: 'Base 8' },
		{ value: '10', label: 'Decimal', note: 'Base 10' },
		{ value: '16', label: 'Hexadecimal', note: 'Base 16' },
		{ value: 'other', label: 'Other base', note: 'Anything from 2 to 36' }
	];

	let input = $state('');
	let from = $state<From>('auto');
	let otherBase = $state(36);
	let target = $state(36);
	let grouped = $state(true);
	let upper = $state(false);

	const detected = $derived.by(() => {
		const s = input.trim().replace(/^[-+]/, '');
		if (from !== 'auto') return from === 'other' ? Number(otherBase) : Number(from);
		if (/^0x/i.test(s)) return 16;
		if (/^0b/i.test(s)) return 2;
		if (/^0o/i.test(s)) return 8;
		return 10;
	});

	const parsed = $derived.by(() => {
		if (!input.trim()) return { value: undefined, error: '' };
		try {
			return { value: parseInteger(input, detected), error: '' };
		} catch (e) {
			return { value: undefined, error: (e as Error).message };
		}
	});

	function fmt(base: number, group: number, sep: string) {
		const v = parsed.value;
		if (v === undefined) return '';
		let s = v.toString(base);
		if (upper) s = s.toUpperCase();
		return grouped && group ? groupDigits(s, group, sep) : s;
	}

	const rows = $derived.by(() => {
		const t = Math.min(36, Math.max(2, Math.floor(Number(target)) || 36));
		return [
			{ name: 'Binary', note: 'Base 2', value: fmt(2, 4, ' ') },
			{ name: 'Octal', note: 'Base 8', value: fmt(8, 3, ' ') },
			{ name: 'Decimal', note: 'Base 10', value: fmt(10, 3, ',') },
			{ name: 'Hexadecimal', note: 'Base 16', value: fmt(16, 4, ' ') },
			{ name: `Base ${t}`, note: 'Pick below', value: fmt(t, 0, '') }
		];
	});

	const info = $derived.by(() => {
		const v = parsed.value;
		if (v === undefined) return '';
		const bits = bitLength(v);
		const bytes = Math.ceil(bits / 8);
		return `${bits} ${bits === 1 ? 'bit' : 'bits'}, fits in ${bytes} ${bytes === 1 ? 'byte' : 'bytes'}${v < 0n ? ' (magnitude; sign shown separately)' : ''}`;
	});
</script>

<div class="layout">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="base-in">Number</label>
			<div class="card-actions">
				{#if from === 'other'}
					<label class="other">
						<span>Base</span>
						<input class="input small" type="number" min="2" max="36" bind:value={otherBase} />
					</label>
				{/if}
				<Dropdown label="Written in" bind:value={from} options={fromOptions} />
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<textarea
			id="base-in"
			class="editor is-data"
			bind:value={input}
			spellcheck="false"
			autocomplete="off"
			placeholder="e.g. 255, 0xff or 0b1111_1111"
		></textarea>
		<div class="foot" class:bad={parsed.error} role={parsed.error ? 'alert' : undefined}>
			{#if parsed.error}
				{parsed.error}
			{:else if from === 'auto' && input.trim()}
				Reading as base {detected}{detected === 10 ? '. Prefix with 0x, 0b or 0o for other bases.' : ', from the prefix.'}
				{#if info}<span class="info">{info}</span>{/if}
			{:else if info}
				{info}
			{:else}
				Spaces, underscores and commas are ignored.
			{/if}
		</div>
	</div>

	<section class="card" aria-labelledby="base-out">
		<div class="card-head">
			<h2 class="card-title" id="base-out">In every base</h2>
			<div class="card-actions">
				<label class="switch"><input type="checkbox" bind:checked={grouped} /> Group digits</label>
				<label class="switch"><input type="checkbox" bind:checked={upper} /> Uppercase</label>
			</div>
		</div>
		<ValueList {rows} stacked empty="Enter a number" />
		<div class="target">
			<label for="base-target">Show base</label>
			<input id="base-target" class="input small" type="number" min="2" max="36" bind:value={target} />
		</div>
	</section>
</div>

<div class="notes">
	<p>
		Numbers of any length work, well past the 2<sup>53</sup> limit of JavaScript's regular numbers, because everything is
		done with <code>BigInt</code>. Spaces, underscores and commas in the input are ignored, so grouped values paste in
		as they are. Negative numbers keep their minus sign; for two's complement bytes, use the Endianness tool.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.layout > .card {
		display: flex;
		flex-direction: column;
	}
	.editor {
		flex: 1;
		min-height: 200px;
		border-radius: 0;
	}
	.foot {
		padding: 12px 24px 14px;
		border-top: 1px solid var(--line);
		font-size: 13.5px;
		color: var(--faint);
	}
	.foot.bad {
		color: var(--danger);
	}
	.info {
		margin-left: 8px;
		padding-left: 8px;
		border-left: 1px solid var(--line);
	}
	.other {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13.5px;
		color: var(--muted);
	}
	.small {
		width: 76px;
		height: 32px;
	}
	h2 {
		margin: 0;
	}
	.card-actions {
		gap: 16px;
	}
	.target {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 20px;
		border-top: 1px solid var(--line);
		font-size: 14px;
		color: var(--muted);
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
