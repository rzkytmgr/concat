<script lang="ts">
	let { size = 28 }: { size?: number } = $props();
</script>

<!-- The concat cat: a nod to con-cat and the Unix `cat` command, which joins files.
     Black and white only; the tile follows the text colour, so it flips to a light
     tile with a dark cat in the dark theme. The eyes are cut-outs in the tile colour. -->
<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
	<rect class="tile" x="1" y="1" width="30" height="30" rx="8" />
	<path class="cat" d="M8 24V8.5l4.6 3.8h6.8L24 8.5V24a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z" />
	<rect class="tile" x="11.6" y="16.5" width="2" height="3.6" rx="1" />
	<rect class="tile" x="18.4" y="16.5" width="2" height="3.6" rx="1" />
</svg>

<style>
	svg {
		flex: none;
		display: block;
	}
	.tile {
		fill: var(--text);
	}
	.cat {
		fill: var(--card);
	}
</style>
