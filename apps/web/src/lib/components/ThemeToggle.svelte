<script lang="ts">
	import { onMount } from 'svelte';

	// Unknown until mounted; the icon itself is picked by CSS so it is right on first paint.
	let dark = $state<boolean>();

	const systemDark = () => matchMedia('(prefers-color-scheme: dark)');

	function effectiveDark() {
		const t = document.documentElement.dataset.theme;
		return t === 'light' || t === 'dark' ? t === 'dark' : systemDark().matches;
	}

	onMount(() => {
		dark = effectiveDark();
		const mq = systemDark();
		const sync = () => (dark = effectiveDark());
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});

	function toggle() {
		const next = effectiveDark() ? 'light' : 'dark';
		document.documentElement.dataset.theme = next;
		try {
			localStorage.setItem('theme', next);
		} catch {
		}
		dark = next === 'dark';
	}
</script>

<button
	type="button"
	class="theme"
	onclick={toggle}
	aria-label="Dark theme"
	aria-pressed={dark}
	title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
>
	<svg class="moon" viewBox="0 0 24 24" aria-hidden="true">
		<path d="M10.65 4.11A8.5 8.5 0 1 0 20.39 13.85A7.2 7.2 0 0 1 10.65 4.11Z" />
		<path class="spark" d="M18 3.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" />
	</svg>
	<svg class="sun" viewBox="0 0 16 16" aria-hidden="true">
		<circle cx="8" cy="8" r="2.8" /><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
	</svg>
</button>

<style>
	.theme {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
		transition:
			background 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease,
			color 0.12s ease;
	}
	.theme:hover {
		background: var(--hover-soft);
		color: var(--text);
	}
	/* Drawn on a 24px grid, so a 2px stroke matches the sun's 1.5px on 16px. */
	.moon {
		stroke-width: 2;
	}
	.moon .spark {
		fill: currentColor;
		stroke-width: 0.8;
	}
	svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	/* Light theme shows the moon (switch to dark); dark theme shows the sun. */
	.sun {
		display: none;
	}
	:global(:root[data-theme='dark']) .sun {
		display: block;
	}
	:global(:root[data-theme='dark']) .moon {
		display: none;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .sun {
			display: block;
		}
		:global(:root:not([data-theme='light'])) .moon {
			display: none;
		}
	}

	@media (max-width: 960px) {
		.theme {
			width: 40px;
			height: 40px;
		}
	}
</style>
