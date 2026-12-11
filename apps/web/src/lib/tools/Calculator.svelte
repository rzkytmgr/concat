<script lang="ts">
	import { onMount } from 'svelte';
	import { evaluate, formatResult, type AngleMode } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { loadJson, saveJson } from '#lib/storage.js';

	interface Entry {
		expr: string;
		result: string;
	}

	let expr = $state('');
	let angle = $state<AngleMode>('deg');
	let ans = $state(0);
	let history = $state<Entry[]>([]);
	let error = $state('');
	let field: HTMLInputElement | undefined = $state();

	const isEntryList = (v: unknown): v is Entry[] =>
		Array.isArray(v) && v.every((e) => e && typeof e.expr === 'string' && typeof e.result === 'string');

	let ready = $state(false);
	onMount(() => {
		history = loadJson('calculator-history', [], isEntryList);
		angle = loadJson('calculator-angle', 'deg' as AngleMode, (v): v is AngleMode => v === 'deg' || v === 'rad');
		ready = true;
	});
	$effect(() => {
		const h = $state.snapshot(history);
		const a = angle;
		if (ready) {
			saveJson('calculator-history', h);
			saveJson('calculator-angle', a);
		}
	});

	const preview = $derived.by(() => {
		if (!expr.trim()) return '';
		try {
			return formatResult(evaluate(expr, { angle, ans }));
		} catch {
			return '';
		}
	});

	function equals() {
		if (!expr.trim()) return;
		try {
			const value = evaluate(expr, { angle, ans });
			const result = formatResult(value);
			history = [{ expr, result }, ...history.filter((h) => h.expr !== expr)].slice(0, 50);
			ans = value;
			expr = Number.isFinite(value) ? result : '';
			error = '';
		} catch (e) {
			error = (e as Error).message;
		}
		field?.focus();
	}

	function insert(text: string) {
		error = '';
		const el = field;
		if (!el) {
			expr += text;
			return;
		}
		const start = el.selectionStart ?? expr.length;
		const end = el.selectionEnd ?? expr.length;
		expr = expr.slice(0, start) + text + expr.slice(end);
		const caret = start + text.length - (text.endsWith('()') ? 1 : 0);
		requestAnimationFrame(() => {
			el.focus();
			el.setSelectionRange(caret, caret);
		});
	}

	function backspace() {
		const el = field;
		const start = el?.selectionStart ?? expr.length;
		const end = el?.selectionEnd ?? expr.length;
		if (start !== end) expr = expr.slice(0, start) + expr.slice(end);
		else if (start > 0) expr = expr.slice(0, start - 1) + expr.slice(start);
		const caret = start === end ? Math.max(0, start - 1) : start;
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(caret, caret);
		});
	}

	function clear() {
		expr = '';
		error = '';
		field?.focus();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || (e.key === '=' && !e.shiftKey)) {
			e.preventDefault();
			equals();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			clear();
		}
	}

	type Key = { label: string; insert?: string; act?: () => void; kind?: 'fn' | 'op' | 'eq' | 'clear' };
	const keys: Key[] = [
		{ label: 'sin', insert: 'sin()', kind: 'fn' },
		{ label: 'cos', insert: 'cos()', kind: 'fn' },
		{ label: 'tan', insert: 'tan()', kind: 'fn' },
		{ label: '(', insert: '(', kind: 'fn' },
		{ label: ')', insert: ')', kind: 'fn' },
		{ label: 'ln', insert: 'ln()', kind: 'fn' },
		{ label: 'log', insert: 'log()', kind: 'fn' },
		{ label: '√', insert: 'sqrt()', kind: 'fn' },
		{ label: 'xʸ', insert: '^', kind: 'fn' },
		{ label: 'n!', insert: '!', kind: 'fn' },
		{ label: '7', insert: '7' },
		{ label: '8', insert: '8' },
		{ label: '9', insert: '9' },
		{ label: '÷', insert: ' / ', kind: 'op' },
		{ label: 'C', act: clear, kind: 'clear' },
		{ label: '4', insert: '4' },
		{ label: '5', insert: '5' },
		{ label: '6', insert: '6' },
		{ label: '×', insert: ' * ', kind: 'op' },
		{ label: '⌫', act: backspace, kind: 'clear' },
		{ label: '1', insert: '1' },
		{ label: '2', insert: '2' },
		{ label: '3', insert: '3' },
		{ label: '−', insert: ' - ', kind: 'op' },
		{ label: '%', insert: '%', kind: 'op' },
		{ label: '0', insert: '0' },
		{ label: '.', insert: '.' },
		{ label: 'π', insert: 'pi', kind: 'fn' },
		{ label: '+', insert: ' + ', kind: 'op' },
		{ label: '=', act: equals, kind: 'eq' }
	];
</script>

<div class="layout">
	<section class="card calc" aria-label="Calculator">
		<div class="display">
			<div class="top">
				<Segmented
					label="Angle unit"
					size="sm"
					bind:value={angle}
					options={[
						{ value: 'deg', label: 'Degrees' },
						{ value: 'rad', label: 'Radians' }
					]}
				/>
				{#if ans !== 0}<span class="ans">ans = {formatResult(ans)}</span>{/if}
			</div>
			<input
				bind:this={field}
				bind:value={expr}
				{onkeydown}
				oninput={() => (error = '')}
				class="expr"
				spellcheck="false"
				autocomplete="off"
				inputmode="decimal"
				aria-label="Expression"
				placeholder="0"
			/>
			<div class="preview" aria-live="polite">
				{#if error}<span class="err">{error}</span>{:else if preview && preview !== expr.trim()}= {preview}{/if}
			</div>
		</div>
		<div class="keys">
			{#each keys as k (k.label)}
				<button
					type="button"
					class="key {k.kind ?? 'num'}"
					onclick={() => (k.act ? k.act() : insert(k.insert ?? ''))}
					aria-label={k.label === '⌫' ? 'Backspace' : k.label === 'C' ? 'Clear' : undefined}
				>
					{k.label}
				</button>
			{/each}
		</div>
	</section>

	<section class="card hist" aria-labelledby="calc-hist">
		<div class="card-head">
			<h2 class="card-title" id="calc-hist">History</h2>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (history = [])} disabled={!history.length}>Clear</button>
			</div>
		</div>
		{#if history.length}
			<ul>
				{#each history as h (h.expr)}
					<li>
						<button type="button" class="reuse" onclick={() => ((expr = h.expr), field?.focus())} title="Edit this expression again">
							<span class="h-expr">{h.expr}</span>
							<span class="h-res">= {h.result}</span>
						</button>
						<CopyButton value={h.result} label="Copy result" compact />
					</li>
				{/each}
			</ul>
		{:else}
			<p class="empty">Results you calculate show up here, and stay in this browser.</p>
		{/if}
	</section>
</div>

<div class="notes">
	<p>
		Type with the keyboard as well as clicking: <kbd>Enter</kbd> calculates and <kbd>Esc</kbd> clears. Besides the
		keys shown you can use <code>e</code>, <code>ans</code> (the last result), <code>mod</code>, <code>abs</code>,
		<code>cbrt</code>, <code>log2</code>, <code>exp</code>, <code>round</code>, <code>floor</code>, <code>ceil</code>,
		<code>min(…)</code>, <code>max(…)</code> and <code>nroot(x, n)</code>. Writing <code>2pi</code> or
		<code>3(4 + 1)</code> multiplies.
	</p>
	<p>
		<code>^</code> binds right to left, so <code>2^3^2</code> is 2<sup>9</sup>, and <code>-2^2</code> is −4. A percent
		sign divides by 100: <code>200 * 15%</code> is 30. Results are shown to 12 significant digits, which hides the usual
		floating-point noise (0.1 + 0.2 shows 0.3). The expression is parsed by the tool itself, never run as code.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 440px) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.hist {
		display: flex;
		flex-direction: column;
		contain: size;
	}
	.hist ul {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}
	.display {
		padding: 18px 20px 12px;
		border-bottom: 1px solid var(--line);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.ans {
		font-size: 13px;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.expr {
		display: block;
		width: 100%;
		margin-top: 18px;
		padding: 0;
		border: 0;
		background: none;
		font-family: var(--font-mono);
		font-size: 30px;
		text-align: right;
		color: var(--text);
		outline: none;
	}
	.preview {
		min-height: 26px;
		margin-top: 4px;
		font-size: 16px;
		text-align: right;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.err {
		font-size: 14px;
		color: var(--danger);
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 8px;
		padding: 16px;
	}
	.key {
		height: 52px;
		border: 0;
		border-radius: var(--radius);
		background: var(--well);
		box-shadow: inset 0 0 0 1px var(--line);
		font: inherit;
		font-size: 18px;
		color: var(--text);
		cursor: pointer;
		transition: background 0.12s;
	}
	.key:hover {
		background: var(--hover);
	}
	.key:active {
		transform: translateY(1px);
	}
	.key.fn {
		font-size: 15px;
		color: var(--muted);
	}
	.key.op {
		background: var(--accent-soft);
	}
	.key.clear {
		font-size: 16px;
		color: var(--danger);
	}
	.key.eq {
		background: var(--accent);
		color: var(--on-accent);
		box-shadow: none;
	}
	.key.eq:hover {
		background: var(--accent-hover);
	}
	h2 {
		margin: 0;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		max-height: 520px;
		overflow-y: auto;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 12px 4px 8px;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.reuse {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 2px;
		padding: 10px 12px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font: inherit;
		color: inherit;
		text-align: right;
		cursor: pointer;
	}
	.reuse:hover {
		background: var(--hover);
	}
	.h-expr {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-mono);
		font-size: 13.5px;
		color: var(--muted);
	}
	.h-res {
		font-family: var(--font-mono);
		font-size: 16px;
		font-weight: 600;
	}
	.empty {
		margin: 0;
		padding: 28px 24px;
		font-size: 14px;
		color: var(--faint);
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.hist {
			contain: none;
		}
	}
</style>
