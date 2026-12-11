<script lang="ts">
	import { gradientCss, type Gradient } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import CodeView from '#lib/components/CodeView.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';

	type Stop = { id: number; color: string; pos: number };
	let seq = 3;
	let type = $state<Gradient['type']>('linear');
	let angle = $state(135);
	let shape = $state<Gradient['shape']>('circle');
	let x = $state(50);
	let y = $state(50);
	let repeating = $state(false);
	let stops = $state<Stop[]>([
		{ id: 1, color: '#7c3aed', pos: 0 },
		{ id: 2, color: '#ec4899', pos: 55 },
		{ id: 3, color: '#f59e0b', pos: 100 }
	]);
	let selected = $state(2);
	let track: HTMLDivElement;

	const css = $derived(gradientCss({ type, angle, shape, x, y, repeating, stops }));
	const sorted = $derived([...stops].sort((a, b) => a.pos - b.pos));
	const trackCss = $derived(`linear-gradient(90deg, ${sorted.map((s) => `${s.color} ${s.pos}%`).join(', ')})`);
	const code = $derived(`background: ${sorted[0]?.color ?? '#000'};\nbackground: ${css};`);
	const current = $derived(stops.find((s) => s.id === selected));

	function hexToRgb(h: string) {
		const n = parseInt(h.slice(1), 16);
		return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	}
	function mix(a: string, b: string, t: number) {
		const [r1, g1, b1] = hexToRgb(a);
		const [r2, g2, b2] = hexToRgb(b);
		const c = (p: number, q: number) => Math.round(p + (q - p) * t).toString(16).padStart(2, '0');
		return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
	}
	function colorAt(pos: number) {
		const s = sorted;
		if (pos <= s[0].pos) return s[0].color;
		for (let i = 1; i < s.length; i++) {
			if (pos <= s[i].pos) return mix(s[i - 1].color, s[i].color, (pos - s[i - 1].pos) / (s[i].pos - s[i - 1].pos || 1));
		}
		return s[s.length - 1].color;
	}

	function addAt(pos: number) {
		const id = ++seq;
		stops.push({ id, color: colorAt(pos), pos: Math.round(pos) });
		selected = id;
	}
	function onTrack(e: MouseEvent) {
		if ((e.target as HTMLElement).closest('.handle')) return;
		const r = track.getBoundingClientRect();
		addAt(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
	}
	function drag(e: PointerEvent, s: Stop) {
		selected = s.id;
		const el = e.currentTarget as HTMLElement;
		el.setPointerCapture(e.pointerId);
		const move = (ev: PointerEvent) => {
			const r = track.getBoundingClientRect();
			const stop = stops.find((x) => x.id === s.id);
			if (stop) stop.pos = Math.round(Math.min(100, Math.max(0, ((ev.clientX - r.left) / r.width) * 100)));
		};
		const up = () => {
			el.removeEventListener('pointermove', move);
			el.removeEventListener('pointerup', up);
		};
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
	}
	function keyMove(e: KeyboardEvent, s: Stop) {
		const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		if (d) {
			e.preventDefault();
			s.pos = Math.min(100, Math.max(0, s.pos + d * (e.shiftKey ? 10 : 1)));
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && stops.length > 2) {
			remove(s.id);
		}
	}
	function remove(id: number) {
		if (stops.length <= 2) return;
		stops = stops.filter((s) => s.id !== id);
		selected = stops[0].id;
	}
	function reverse() {
		for (const s of stops) s.pos = 100 - s.pos;
	}
	function spread() {
		sorted.forEach((s, i) => {
			const stop = stops.find((x) => x.id === s.id);
			if (stop) stop.pos = Math.round((i / (sorted.length - 1)) * 100);
		});
	}

	const PRESETS: { name: string; stops: [string, number][]; angle: number }[] = [
		{ name: 'Dusk', stops: [['#7c3aed', 0], ['#ec4899', 55], ['#f59e0b', 100]], angle: 135 },
		{ name: 'Sea', stops: [['#0ea5e9', 0], ['#22d3ee', 50], ['#a7f3d0', 100]], angle: 160 },
		{ name: 'Forest', stops: [['#14532d', 0], ['#65a30d', 100]], angle: 90 },
		{ name: 'Ember', stops: [['#7f1d1d', 0], ['#ea580c', 60], ['#fde047', 100]], angle: 45 },
		{ name: 'Mono', stops: [['#111827', 0], ['#9ca3af', 100]], angle: 180 },
		{ name: 'Candy', stops: [['#f9a8d4', 0], ['#c4b5fd', 50], ['#93c5fd', 100]], angle: 120 }
	];
	function preset(p: (typeof PRESETS)[number]) {
		stops = p.stops.map(([color, pos]) => ({ id: ++seq, color, pos }));
		angle = p.angle;
		selected = stops[0].id;
	}
</script>

<div class="layout">
	<div class="stage card" style:background={css} role="img" aria-label="Gradient preview"></div>

	<section class="card panel">
		<div class="body">
			<div class="field">
				<span class="field-label">Type</span>
				<Segmented
					label="Type"
					bind:value={type}
					block
					options={[
						{ value: 'linear', label: 'Linear' },
						{ value: 'radial', label: 'Radial' },
						{ value: 'conic', label: 'Conic' }
					]}
				/>
			</div>

			{#if type !== 'radial'}
				<div class="field">
					<label class="field-label" for="g-angle">{type === 'conic' ? 'Start angle' : 'Angle'} <span class="val">{angle}°</span></label>
					<input id="g-angle" type="range" min="0" max="360" bind:value={angle} />
				</div>
			{:else}
				<div class="field">
					<span class="field-label">Shape</span>
					<Segmented
						label="Shape"
						bind:value={shape}
						options={[
							{ value: 'circle', label: 'Circle' },
							{ value: 'ellipse', label: 'Ellipse' }
						]}
					/>
				</div>
			{/if}
			{#if type !== 'linear'}
				<div class="two">
					<div class="field">
						<label class="field-label" for="g-x">Center X <span class="val">{x}%</span></label>
						<input id="g-x" type="range" min="0" max="100" bind:value={x} />
					</div>
					<div class="field">
						<label class="field-label" for="g-y">Center Y <span class="val">{y}%</span></label>
						<input id="g-y" type="range" min="0" max="100" bind:value={y} />
					</div>
				</div>
			{/if}

			<div class="field">
				<span class="field-label">Color stops <span class="val">click the bar to add one</span></span>
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="track" bind:this={track} style:background={trackCss} onclick={onTrack}>
					{#each stops as s (s.id)}
						<button
							type="button"
							class="handle"
							class:sel={s.id === selected}
							style:left="{s.pos}%"
							style:--c={s.color}
							aria-label="Stop {s.color} at {s.pos}%"
							onpointerdown={(e) => drag(e, s)}
							onkeydown={(e) => keyMove(e, s)}
							onfocus={() => (selected = s.id)}
						></button>
					{/each}
				</div>
			</div>

			{#if current}
				<div class="stop">
					<input type="color" value={/^#[0-9a-f]{6}$/i.test(current.color) ? current.color : '#000000'} oninput={(e) => (current.color = e.currentTarget.value)} aria-label="Stop color" />
					<input class="input is-data hex" bind:value={current.color} aria-label="Stop color as hex" spellcheck="false" />
					<input class="input num" type="number" min="0" max="100" bind:value={current.pos} aria-label="Stop position in percent" />
					<span class="pct">%</span>
					<button type="button" class="btn quiet" onclick={() => remove(current.id)} disabled={stops.length <= 2}>Remove</button>
				</div>
			{/if}

			<div class="acts">
				<button type="button" class="btn quiet" onclick={reverse}>Reverse</button>
				<button type="button" class="btn quiet" onclick={spread}>Space evenly</button>
				<label class="switch"><input type="checkbox" bind:checked={repeating} /> Repeating</label>
			</div>
		</div>
	</section>
</div>

<div class="presets" aria-label="Presets">
	{#each PRESETS as p (p.name)}
		<button type="button" class="preset" onclick={() => preset(p)} style:background={`linear-gradient(${p.angle}deg, ${p.stops.map(([c, s]) => `${c} ${s}%`).join(', ')})`}>
			<span>{p.name}</span>
		</button>
	{/each}
</div>

<section class="card out" aria-labelledby="g-css">
	<div class="card-head">
		<h2 class="card-title" id="g-css">CSS</h2>
		<div class="card-actions"><CopyButton value={code} label="Copy CSS" /></div>
	</div>
	<CodeView value={code} lang="css" label="Gradient CSS" />
</section>

<div class="notes">
	<p>
		Drag the handles under the bar to move a stop, or use the arrow keys after focusing one (hold Shift for steps of 10).
		Delete removes the focused stop. Stops are written in order of position, so dragging one past another simply swaps
		where the colors fall.
	</p>
	<p>
		The CSS starts with a plain <code>background</code> in the first color as a fallback; every current browser supports all
		three gradient types. Colors blend in sRGB, which can look gray in the middle when two colors are opposite each other;
		adding a stop with a brighter color in between avoids that.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(320px, 2fr);
		gap: 20px;
		align-items: stretch;
	}
	.stage {
		min-height: 380px;
		border: 1px solid var(--line);
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 20px 24px 22px;
	}
	.field {
		margin: 0;
	}
	.val {
		margin-left: 6px;
		font-weight: 400;
		color: var(--faint);
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	.track {
		position: relative;
		height: 28px;
		margin: 4px 10px 18px;
		border-radius: 6px;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
		cursor: copy;
	}
	.handle {
		position: absolute;
		top: 100%;
		width: 18px;
		height: 18px;
		margin: 2px 0 0 -9px;
		padding: 0;
		border: 2px solid var(--card);
		border-radius: 50%;
		background: var(--c);
		box-shadow: 0 0 0 1px var(--line), 0 1px 3px rgb(0 0 0 / 0.25);
		cursor: grab;
		touch-action: none;
	}
	.handle.sel {
		box-shadow: 0 0 0 2px var(--text), 0 1px 3px rgb(0 0 0 / 0.25);
	}
	.stop {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.stop input[type='color'] {
		width: 40px;
		height: 40px;
		padding: 2px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
	}
	.hex {
		width: 110px;
	}
	.num {
		width: 72px;
	}
	.pct {
		color: var(--faint);
		margin-left: -4px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
		gap: 10px;
		margin: 20px 0;
	}
	.preset {
		display: flex;
		align-items: flex-end;
		height: 64px;
		padding: 8px 10px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		cursor: pointer;
	}
	.preset span {
		padding: 1px 8px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.85);
		font-size: 12px;
		font-weight: 600;
		color: #111;
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.stage {
			min-height: 240px;
		}
	}
</style>
