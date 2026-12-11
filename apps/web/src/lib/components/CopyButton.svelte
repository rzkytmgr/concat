<script lang="ts">
	let {
		value,
		label = 'Copy',
		compact = false
	}: { value: string; label?: string; compact?: boolean } = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
</script>

<button type="button" class="btn" class:quiet={compact} class:done={copied} onclick={copy} disabled={!value} aria-label={label}>
	{#if copied}
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
	{:else}
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
	{/if}
	<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
</button>

<style>
	.done,
	.done:hover:not(:disabled) {
		color: var(--accent-ink);
	}
</style>
