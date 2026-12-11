<script lang="ts" generics="T extends string">
	let {
		options,
		value = $bindable(),
		label,
		size = 'md',
		block = false
	}: {
		options: { value: T; label: string }[];
		value: T;
		label: string;
		size?: 'sm' | 'md';
		block?: boolean;
	} = $props();
</script>

<div class="seg {size}" class:block role="radiogroup" aria-label={label}>
	{#each options as opt (opt.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === opt.value}
			class:active={value === opt.value}
			onclick={() => (value = opt.value)}
		>
			{opt.label}
		</button>
	{/each}
</div>

<style>
	.seg {
		display: inline-flex;
		padding: 3px;
		gap: 2px;
		border-radius: 9px;
		background: var(--hover);
	}
	button {
		height: 30px;
		padding: 0 14px;
		border: 0;
		border-radius: 7px;
		background: none;
		color: var(--muted);
		font-size: 13.5px;
		font-weight: 500;
		cursor: pointer;
		transition:
			background 0.12s ease,
			color 0.12s ease;
	}
	button:hover {
		color: var(--text);
	}
	button.active {
		background: var(--card);
		color: var(--text);
		box-shadow:
			0 1px 2px rgb(0 0 0 / 0.08),
			0 0 0 1px var(--line);
	}
	.sm button {
		height: 26px;
		padding: 0 10px;
		font-size: 12.5px;
	}
	.block {
		display: flex;
		width: 100%;
	}
	.block button {
		flex: 1;
	}
</style>
