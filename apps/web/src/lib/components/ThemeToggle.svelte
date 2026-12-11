<script lang="ts">
	import Dropdown from './Dropdown.svelte';

	type Theme = 'system' | 'light' | 'dark';

	let theme = $state<Theme>('system');
	let ready = false;

	$effect(() => {
		const t = document.documentElement.dataset.theme;
		theme = t === 'light' || t === 'dark' ? t : 'system';
		ready = true;
	});

	$effect(() => {
		const t = theme;
		if (!ready) return;
		const root = document.documentElement;
		if (t === 'system') delete root.dataset.theme;
		else root.dataset.theme = t;
		try {
			if (t === 'system') localStorage.removeItem('theme');
			else localStorage.setItem('theme', t);
		} catch {
		}
	});
</script>

<Dropdown
	label="Theme"
	bind:value={theme}
	options={[
		{ value: 'system', label: 'System', note: 'Follow your device' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	]}
>
	{#snippet icon()}
		<svg class="theme-icon" viewBox="0 0 16 16" aria-hidden="true">
			{#if theme === 'light'}
				<circle cx="8" cy="8" r="2.8" /><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
			{:else if theme === 'dark'}
				<path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z" />
			{:else}
				<rect x="2" y="3" width="12" height="8.5" rx="1.5" /><path d="M5.5 14h5M8 11.5V14" />
			{/if}
		</svg>
	{/snippet}
</Dropdown>

<style>
	.theme-icon {
		fill: none;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
