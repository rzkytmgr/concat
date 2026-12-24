<script lang="ts">
	import { gradientCss, type Gradient } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import CodeView from '#lib/components/CodeView.svelte';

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

	let copied = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(code);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
	const typeName = $derived(type === 'linear' ? 'Linear' : type === 'radial' ? 'Radial' : 'Conic');
</script>

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="Gradient generator">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={copy} title="Copy the CSS">
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
				{/if}
				<span aria-live="polite">{copied ? 'Copied' : 'Copy CSS'}</span>
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={reverse} title="Mirror every stop">Reverse</button>
			<button type="button" class="ws-mb" onclick={spread} title="Put the stops at equal distances">Space evenly</button>
		</div>
		<div class="ws-group ws-options">
			<span class="opt-label" aria-hidden="true">Type</span>
			<Segmented
				label="Type"
				size="sm"
				bind:value={type}
				options={[
					{ value: 'linear', label: 'Linear' },
					{ value: 'radial', label: 'Radial' },
					{ value: 'conic', label: 'Conic' }
				]}
			/>
			<label class="switch"><input type="checkbox" bind:checked={repeating} /> Repeating</label>
		</div>
	</div>

	<div class="body">
		<section class="ws-pane main" aria-label="Preview">
			<div class="stage">
				<div class="preview" style:background={css} role="img" aria-label="Gradient preview"></div>
			</div>
			<div class="code">
				<CodeView value={code} lang="css" label="Gradient CSS" rows={2} />
			</div>
		</section>

		<aside class="side ws-side" aria-label="Gradient settings">
			<section class="side-section" aria-labelledby="g-stops">
				<h2 id="g-stops">Color stops <span class="dim">click the bar to add one</span></h2>
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="track" bind:this={track} style:background={trackCss} onclick={onTrack}>
					{#each stops as st (st.id)}
						<button
							type="button"
							class="handle"
							class:sel={st.id === selected}
							style:left="{st.pos}%"
							style:--c={st.color}
							aria-label="Stop {st.color} at {st.pos}%"
							onpointerdown={(e) => drag(e, st)}
							onkeydown={(e) => keyMove(e, st)}
							onfocus={() => (selected = st.id)}
						></button>
					{/each}
				</div>
				{#if current}
					<div class="stop">
						<input type="color" value={/^#[0-9a-f]{6}$/i.test(current.color) ? current.color : '#000000'} oninput={(e) => (current.color = e.currentTarget.value)} aria-label="Stop color" />
						<input class="ws-input hex" bind:value={current.color} aria-label="Stop color as hex" spellcheck="false" />
						<input class="ws-input num" type="number" min="0" max="100" bind:value={current.pos} aria-label="Stop position in percent" />
						<span class="pct">%</span>
						<button type="button" class="ws-link" onclick={() => remove(current.id)} disabled={stops.length <= 2}>Remove</button>
					</div>
				{/if}
			</section>

			<section class="side-section" aria-labelledby="g-dir">
				<h2 id="g-dir">{type === 'linear' ? 'Direction' : type === 'radial' ? 'Shape and center' : 'Start and center'}</h2>
				{#if type !== 'radial'}
					<label class="side-field">
						<span>{type === 'conic' ? 'Start angle' : 'Angle'} <b>{angle}°</b></span>
						<input id="g-angle" type="range" min="0" max="360" bind:value={angle} />
					</label>
				{:else}
					<Segmented
						label="Shape"
						size="sm"
						bind:value={shape}
						options={[
							{ value: 'circle', label: 'Circle' },
							{ value: 'ellipse', label: 'Ellipse' }
						]}
					/>
				{/if}
				{#if type !== 'linear'}
					<div class="two">
						<label class="side-field">
							<span>Center X <b>{x}%</b></span>
							<input id="g-x" type="range" min="0" max="100" bind:value={x} />
						</label>
						<label class="side-field">
							<span>Center Y <b>{y}%</b></span>
							<input id="g-y" type="range" min="0" max="100" bind:value={y} />
						</label>
					</div>
				{/if}
			</section>

			<section class="side-section" aria-labelledby="g-presets">
				<h2 id="g-presets">Presets</h2>
				<div class="presets">
					{#each PRESETS as p (p.name)}
						<button type="button" class="preset" onclick={() => preset(p)} style:background={`linear-gradient(${p.angle}deg, ${p.stops.map(([c, s]) => `${c} ${s}%`).join(', ')})`}>
							<span>{p.name}</span>
						</button>
					{/each}
				</div>
			</section>
		</aside>
	</div>

	<footer class="ws-status">
		<span class="ws-state ok"><span class="ws-dot" aria-hidden="true"></span>{repeating ? 'Repeating ' : ''}{typeName.toLowerCase()} gradient</span>
		<span class="ws-counts">
			<span>{stops.length} stops</span>
			{#if type !== 'radial'}<span>{angle}°</span>{/if}
			{#if type !== 'linear'}<span>at {x}% {y}%</span>{/if}
		</span>
		<span class="ws-local">Made in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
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
</div>

<style>
	svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* The preview takes the space; settings on the right. */
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		flex: 1;
		min-height: 0;
	}
	.main {
		min-height: 0;
	}
	.stage {
		flex: 1;
		min-height: 0;
		padding: 32px;
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.preview {
		width: 100%;
		height: 100%;
		border-radius: var(--radius-lg);
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.code {
		flex: none;
		border-top: 1px solid var(--line);
	}
	/* Two lines of CSS, flush with the frame. */
	.code :global(.editor) {
		border: 0;
		border-radius: 0;
		resize: none;
	}
	.side {
		border-left: 1px solid var(--line);
		background: var(--card);
	}
	.dim {
		margin-left: 4px;
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
		color: var(--faint);
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field b {
		margin-left: 4px;
		font-weight: 500;
		color: var(--text);
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	.track {
		position: relative;
		height: 28px;
		margin: 2px 10px 22px;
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
		gap: 6px;
		font-size: 13px;
	}
	.stop input[type='color'] {
		flex: none;
		width: 32px;
		height: 30px;
		padding: 2px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--card);
	}
	.hex {
		width: 92px;
	}
	.num {
		width: 58px;
	}
	.pct {
		margin-left: -2px;
		color: var(--faint);
	}
	.stop .ws-link {
		margin-left: auto;
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.preset {
		display: flex;
		align-items: flex-end;
		height: 52px;
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		cursor: pointer;
	}
	.preset span {
		padding: 1px 7px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.85);
		font-size: 11.5px;
		font-weight: 600;
		color: #111;
	}
	.switch {
		font-size: 13.5px;
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(240px, 1fr) auto;
		}
		.side {
			max-height: 45%;
			border-left: 0;
			border-top: 1px solid var(--line);
		}
	}
</style>
