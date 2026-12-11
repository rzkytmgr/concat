<script lang="ts" generics="T extends string | number">
	import type { Snippet } from 'svelte';

	type Option = { value: T; label: string; note?: string };

	let {
		value = $bindable(),
		options,
		label,
		id,
		align = 'end',
		variant = 'text',
		disabled = false,
		searchable,
		placeholder = 'Search',
		onchange,
		text,
		icon
	}: {
		value: T;
		options: Option[];
		label: string;
		id?: string;
		align?: 'start' | 'end';
		variant?: 'text' | 'field';
		disabled?: boolean;
		searchable?: boolean;
		placeholder?: string;
		onchange?: (value: T) => void;
		text?: string;
		icon?: Snippet;
	} = $props();

	const uid = $props.id();
	let open = $state(false);
	let active = $state(0);
	let query = $state('');
	let pos = $state({ top: 0, left: 0, minWidth: 0, maxHeight: 340, up: false });
	let root: HTMLDivElement;
	let trigger: HTMLButtonElement;
	let panel = $state<HTMLDivElement>();
	let list = $state<HTMLUListElement>();
	let search = $state<HTMLInputElement>();

	const canSearch = $derived(searchable ?? options.length > 6);
	const current = $derived(options.find((o) => o.value === value) ?? options[0]);
	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return options;
		return options.filter((o) => `${o.label} ${o.note ?? ''} ${o.value}`.toLowerCase().includes(q));
	});
	const optionId = (i: number) => `${uid}-opt-${i}`;

	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}

	function place() {
		const r = trigger.getBoundingClientRect();
		const below = innerHeight - r.bottom - 12;
		const above = r.top - 12;
		const up = below < 240 && above > below;
		const maxHeight = Math.min(380, Math.max(160, up ? above : below));
		const minWidth = variant === 'field' ? r.width : 220;
		const width = Math.max(minWidth, 220);
		let left = align === 'end' && variant !== 'field' ? r.right - width : r.left;
		left = Math.max(8, Math.min(left, innerWidth - width - 8));
		pos = { top: up ? r.top - 6 : r.bottom + 6, left, minWidth, maxHeight, up };
	}

	function show() {
		query = '';
		active = Math.max(0, options.findIndex((o) => o.value === value));
		place();
		open = true;
		requestAnimationFrame(() => {
			if (canSearch) search?.focus();
			else list?.focus();
			scrollToActive();
		});
	}

	function hide(refocus = true, visible = true) {
		open = false;
		if (refocus) trigger.focus({ focusVisible: visible } as FocusOptions);
	}

	function pick(i: number, byPointer = false) {
		const o = shown[i];
		if (!o) return;
		value = o.value;
		onchange?.(o.value);
		hide(true, !byPointer);
	}

	function scrollToActive() {
		list?.querySelector(`#${CSS.escape(optionId(active))}`)?.scrollIntoView({ block: 'nearest' });
	}

	function move(to: number) {
		if (!shown.length) return;
		active = (to + shown.length) % shown.length;
		scrollToActive();
	}

	function ontriggerkey(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			show();
		}
	}

	function onpanelkey(e: KeyboardEvent) {
		const keys: Record<string, () => void> = {
			ArrowDown: () => move(active + 1),
			ArrowUp: () => move(active - 1),
			Enter: () => pick(active),
			Escape: () => hide()
		};
		if (!canSearch) {
			keys.Home = () => move(0);
			keys.End = () => move(shown.length - 1);
			keys[' '] = () => pick(active);
		}
		if (e.key === 'Tab') return hide(false);
		const run = keys[e.key];
		if (run) {
			e.preventDefault();
			e.stopPropagation();
			run();
			return;
		}
		if (!canSearch && e.key.length === 1) {
			const k = e.key.toLowerCase();
			const n = shown.length;
			for (let step = 1; step <= n; step++) {
				const i = (active + step) % n;
				if (shown[i].label.toLowerCase().startsWith(k)) return move(i);
			}
		}
	}

	function onpointerdown(e: PointerEvent) {
		if (!open) return;
		const t = e.target as Node;
		if (!root.contains(t) && !panel?.contains(t)) hide(false);
	}

	function onreflow(e: Event) {
		if (!open) return;
		if (e.type === 'scroll' && panel?.contains(e.target as Node)) return;
		place();
	}

</script>

<svelte:window {onpointerdown} onresize={onreflow} onscrollcapture={onreflow} />

<div class="dropdown v-{variant}" class:start={align === 'start'} bind:this={root}>
	<button
		bind:this={trigger}
		{id}
		type="button"
		class="trigger"
		class:iconic={!!icon}
		title={icon ? `${label}: ${current?.label ?? ''}` : undefined}
		aria-haspopup="listbox"
		aria-expanded={open}
		aria-controls="{uid}-list"
		aria-label={text !== undefined ? label : `${label}: ${current?.label ?? ''}`}
		{disabled}
		onclick={() => (open ? hide() : show())}
		onkeydown={ontriggerkey}
	>
		{#if icon}
			{@render icon()}
		{:else}
			<span class="current" class:placeholder={text !== undefined}>{text ?? current?.label ?? ''}</span>
			<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5" /></svg>
		{/if}
	</button>
</div>

{#if open}
	<div
		use:portal
		bind:this={panel}
		class="panel"
		class:up={pos.up}
		style:top="{pos.top}px"
		style:left="{pos.left}px"
		style:min-width="{Math.max(pos.minWidth, 220)}px"
		style:--max-h="{pos.maxHeight}px"
		onkeydown={onpanelkey}
		role="presentation"
	>
		{#if canSearch}
			<div class="find">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				<input
					bind:this={search}
					bind:value={query}
					oninput={() => (active = 0)}
					type="text"
					{placeholder}
					aria-label="Search {label}"
					aria-controls="{uid}-list"
					aria-activedescendant={shown.length ? optionId(active) : undefined}
					autocomplete="off"
					spellcheck="false"
				/>
			</div>
		{/if}
		<ul
			bind:this={list}
			id="{uid}-list"
			role="listbox"
			tabindex="-1"
			aria-label={label}
			aria-activedescendant={!canSearch && shown.length ? optionId(active) : undefined}
		>
			{#each shown as o, i (o.value)}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={optionId(i)}
					role="option"
					aria-selected={o.value === value}
					class:active={i === active}
					onpointermove={() => (active = i)}
					onclick={() => pick(i, true)}
				>
					<span class="text">
						<span class="label">{o.label}</span>
						{#if o.note}<span class="note">{o.note}</span>{/if}
					</span>
					{#if o.value === value}
						<svg class="check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
					{/if}
				</li>
			{:else}
				<li class="none" role="presentation">Nothing matches “{query.trim()}”</li>
			{/each}
		</ul>
	</div>
{/if}

<style>
	.dropdown {
		position: relative;
		min-width: 0;
	}
	.trigger {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 34px;
		padding: 0 8px 0 10px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		font-size: 13.5px;
		font-weight: 500;
		color: var(--text);
		white-space: nowrap;
		cursor: pointer;
		transition:
			background 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.current {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.current.placeholder {
		color: var(--faint);
	}
	.start .trigger {
		height: 40px;
		margin-left: -10px;
	}
	.trigger:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.v-text .trigger:hover:not(:disabled),
	.v-text .trigger[aria-expanded='true'] {
		background: var(--hover);
	}
	.chev {
		flex: none;
		width: 15px;
		height: 15px;
		fill: none;
		stroke: var(--muted);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.15s ease;
	}
	.trigger[aria-expanded='true'] .chev {
		transform: rotate(180deg);
	}

	.v-field {
		width: 100%;
	}
	.v-field .trigger {
		justify-content: space-between;
		gap: 10px;
		width: 100%;
		height: 40px;
		margin: 0;
		padding: 0 10px 0 12px;
		border: 1px solid var(--line);
		background: var(--card);
		font-size: 15px;
		font-weight: 400;
	}
	.v-field .trigger:hover:not(:disabled) {
		border-color: var(--line-strong);
	}
	.v-field .trigger[aria-expanded='true'] {
		border-color: var(--line-strong);
		box-shadow: 0 0 0 3px var(--accent-soft);
	}

	.trigger.iconic {
		justify-content: center;
		width: 36px;
		height: 36px;
		padding: 0;
		color: var(--muted);
	}
	.trigger.iconic:hover,
	.trigger.iconic[aria-expanded='true'] {
		color: var(--text);
	}
	.trigger.iconic :global(svg) {
		width: 18px;
		height: 18px;
		stroke: currentColor;
	}

	.panel {
		position: fixed;
		z-index: 100;
		display: flex;
		flex-direction: column;
		width: max-content;
		max-width: min(360px, calc(100vw - 16px));
		max-height: var(--max-h);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		box-shadow:
			0 10px 30px rgb(0 0 0 / 0.12),
			0 2px 6px rgb(0 0 0 / 0.06);
		color: var(--text);
		font-family: var(--font-sans);
		animation: pop 0.12s ease;
	}
	.panel.up {
		transform: translateY(-100%);
		animation-name: pop-up;
	}
	@keyframes pop {
		from {
			opacity: 0;
			translate: 0 -4px;
		}
	}
	@keyframes pop-up {
		from {
			opacity: 0;
			translate: 0 4px;
		}
	}
	.find {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: none;
		padding: 0 12px;
		border-bottom: 1px solid var(--line);
	}
	.find svg {
		flex: none;
		width: 14px;
		height: 14px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.find input {
		flex: 1;
		min-width: 0;
		height: 40px;
		padding: 0;
		border: 0;
		background: transparent;
		outline: none;
		font: inherit;
		font-size: 14px;
		color: var(--text);
	}
	.find input::placeholder {
		color: var(--faint);
	}
	ul {
		flex: 1;
		min-height: 0;
		margin: 0;
		padding: 5px;
		overflow-y: auto;
		list-style: none;
		outline: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 7px 10px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	li.active {
		background: var(--hover);
	}
	li.none {
		padding: 14px 10px;
		font-size: 13.5px;
		color: var(--faint);
		cursor: default;
	}
	.text {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}
	.label {
		font-size: 14px;
		font-weight: 500;
	}
	.note {
		font-size: 12.5px;
		color: var(--faint);
	}
	.check {
		flex: none;
		width: 15px;
		height: 15px;
		fill: none;
		stroke: var(--accent-ink, var(--text));
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
