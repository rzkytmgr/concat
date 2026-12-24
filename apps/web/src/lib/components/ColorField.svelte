<script lang="ts">
	import { parseColor, toHex } from '@concat/core';

	let { value = $bindable(), id, label }: { value: string; id: string; label: string } = $props();

	const swatch = $derived.by(() => {
		try {
			return toHex(parseColor(value), false);
		} catch {
			return '#000000';
		}
	});
</script>

<div class="field">
	<label class="field-label" for={id}>{label}</label>
	<div class="cf-row">
		<label class="swatch" style:--c={swatch}>
			<input type="color" value={swatch} oninput={(e) => (value = e.currentTarget.value)} aria-label="{label} picker" />
		</label>
		<input {id} class="input is-data" bind:value spellcheck="false" autocomplete="off" />
	</div>
</div>

<style>
	/* Not .row: that global class in app.css is the tool list row. */
	.cf-row {
		display: flex;
		gap: 8px;
	}
	.swatch {
		position: relative;
		flex: none;
		width: 42px;
		border-radius: var(--radius-sm);
		background: var(--c);
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
		cursor: pointer;
	}
	.swatch input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
	.swatch:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.input {
		flex: 1;
		min-width: 0;
	}
</style>
