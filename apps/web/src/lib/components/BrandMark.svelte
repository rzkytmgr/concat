<script lang="ts">
	let { size = 28 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
	<rect x="1" y="1" width="26" height="26" rx="8" fill="#171717" />
	<path d="M9.4 18.2h9.2l1.5 3.6a.8.8 0 0 1-.7 1.1H8.6a.8.8 0 0 1-.7-1.1z" fill="#534ab7" />
	<circle cx="14" cy="12.3" r="6.8" fill="#7f77dd" />
	<ellipse cx="11.6" cy="9.6" rx="2.6" ry="1.7" transform="rotate(-35 11.6 9.6)" fill="#cecbf6" />
	<path d="M16.2 12.2q.3 1.6 1.9 1.9q-1.6.3-1.9 1.9q-.3-1.6-1.9-1.9q1.6-.3 1.9-1.9z" fill="#fff" />
</svg>

<style>
	svg {
		flex: none;
		display: block;
	}
</style>
