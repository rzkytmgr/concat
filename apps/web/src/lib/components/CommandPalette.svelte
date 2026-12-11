<script lang="ts">
	import { categories, getTool, searchTools, tools, type ToolMeta } from '@concat/core';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import ToolIcon from './ToolIcon.svelte';
	import { prefs } from '#lib/prefs.svelte.js';

	let { open = $bindable(false) }: { open: boolean } = $props();

	const uid = $props.id();
	let query = $state('');
	let active = $state(0);
	let field = $state<HTMLInputElement>();
	let list = $state<HTMLUListElement>();
	let returnTo: HTMLElement | null = null;

	const ready = tools.filter((t) => t.status === 'ready');
	const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? '';
	const bySlug = (slugs: string[]) => slugs.map((s) => getTool(s)).filter((t): t is ToolMeta => !!t && t.status === 'ready');

	type Group = { title: string; items: ToolMeta[] };

	const groups = $derived.by((): Group[] => {
		const q = query.trim().toLowerCase();
		if (q) {
			const inCategory = categories.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id);
			const hits = new Set(searchTools(q, ready));
			const items = ready.filter((t) => hits.has(t) || inCategory.includes(t.category));
			return items.length ? [{ title: 'Tools', items }] : [];
		}
		const fav = bySlug(prefs.favorites);
		const recent = bySlug(prefs.recent).filter((t) => !prefs.favorites.includes(t.slug));
		const out: Group[] = [];
		if (fav.length) out.push({ title: 'Favorites', items: fav });
		if (recent.length) out.push({ title: 'Recently used', items: recent });
		const seen = new Set([...fav, ...recent].map((t) => t.slug));
		out.push({ title: out.length ? 'All tools' : 'Tools', items: ready.filter((t) => !seen.has(t.slug)) });
		return out;
	});

	const flat = $derived(groups.flatMap((g) => g.items));
	const optionId = (i: number) => `${uid}-opt-${i}`;

	$effect(() => {
		if (!open) return;
		prefs.load();
		returnTo = document.activeElement as HTMLElement | null;
		query = '';
		active = 0;
		requestAnimationFrame(() => field?.focus());
	});

	function close(refocus = true) {
		open = false;
		if (refocus) returnTo?.focus?.();
	}

	function go(tool: ToolMeta | undefined) {
		if (!tool) return;
		close(false);
		goto(resolve('/tools/[slug]', { slug: tool.slug }) + '/');
	}

	function move(to: number) {
		if (!flat.length) return;
		active = (to + flat.length) % flat.length;
		list?.querySelector(`#${CSS.escape(optionId(active))}`)?.scrollIntoView({ block: 'nearest' });
	}

	function onkeydown(e: KeyboardEvent) {
		const keys: Record<string, () => void> = {
			ArrowDown: () => move(active + 1),
			ArrowUp: () => move(active - 1),
			PageDown: () => move(Math.min(flat.length - 1, active + 8)),
			PageUp: () => move(Math.max(0, active - 8)),
			Enter: () => go(flat[active]),
			Escape: () => close()
		};
		const run = keys[e.key];
		if (run) {
			e.preventDefault();
			e.stopPropagation();
			run();
		}
		if (e.key === 'Tab') e.preventDefault();
	}
</script>

{#if open}
	<div class="backdrop" role="presentation" onclick={() => close()}></div>
	<div class="palette" role="dialog" aria-modal="true" aria-label="Find a tool" {onkeydown} tabindex="-1">
		<div class="find">
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
			<input
				bind:this={field}
				bind:value={query}
				oninput={() => (active = 0)}
				type="text"
				role="combobox"
				aria-expanded="true"
				aria-controls="{uid}-list"
				aria-activedescendant={flat.length ? optionId(active) : undefined}
				placeholder="Search {ready.length} tools"
				autocomplete="off"
				spellcheck="false"
			/>
			<kbd>Esc</kbd>
		</div>

		<ul bind:this={list} id="{uid}-list" role="listbox" aria-label="Tools">
			{#each groups as group, g (group.title)}
				{@const offset = groups.slice(0, g).reduce((n, x) => n + x.items.length, 0)}
				<li class="heading" role="presentation">{group.title}</li>
				{#each group.items as tool, i (tool.slug)}
					{@const index = offset + i}
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id={optionId(index)}
						role="option"
						aria-selected={index === active}
						class:active={index === active}
						onpointermove={() => (active = index)}
						onclick={() => go(tool)}
					>
						<ToolIcon slug={tool.slug} category={tool.category} size="sm" />
						<span class="name">{tool.name}</span>
						<span class="cat">{categoryName(tool.category)}</span>
						{#if prefs.favorites.includes(tool.slug)}
							<svg class="fav" viewBox="0 0 16 16" aria-label="Favorite"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>
						{/if}
					</li>
				{/each}
			{:else}
				<li class="none" role="presentation">No tool matches “{query.trim()}”. Try a shorter word.</li>
			{/each}
		</ul>

		<div class="foot" aria-hidden="true">
			<span><kbd>↑</kbd><kbd>↓</kbd> move</span>
			<span><kbd>Enter</kbd> open</span>
			<span class="end">Star a tool in the top bar to pin it here</span>
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 90;
		background: rgb(20 18 12 / 0.38);
		backdrop-filter: blur(2px);
		animation: fade 0.12s ease;
	}
	.palette {
		position: fixed;
		top: min(14vh, 120px);
		left: 50%;
		z-index: 91;
		display: flex;
		flex-direction: column;
		width: min(640px, calc(100vw - 24px));
		max-height: min(560px, calc(100dvh - 2 * min(14vh, 120px)));
		translate: -50% 0;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		box-shadow:
			0 24px 60px rgb(0 0 0 / 0.22),
			0 4px 12px rgb(0 0 0 / 0.08);
		overflow: hidden;
		outline: none;
		animation: rise 0.14s ease;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(-6px) scale(0.99);
		}
	}
	.find {
		display: flex;
		align-items: center;
		gap: 12px;
		flex: none;
		height: 56px;
		padding: 0 16px 0 18px;
		border-bottom: 1px solid var(--line);
	}
	.find > svg {
		flex: none;
		width: 18px;
		height: 18px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.find input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		outline: none;
		font-size: 16.5px;
	}
	.find input::placeholder {
		color: var(--faint);
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border: 1px solid var(--line);
		border-radius: 5px;
		font-family: var(--font-mono);
		font-size: 11.5px;
		color: var(--faint);
	}
	ul {
		flex: 1;
		min-height: 0;
		margin: 0;
		padding: 6px 8px 10px;
		overflow-y: auto;
		list-style: none;
	}
	.heading {
		padding: 12px 10px 6px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.02em;
		color: var(--faint);
	}
	li[role='option'] {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 44px;
		padding: 0 10px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	li.active {
		background: var(--hover);
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 14.5px;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cat {
		font-size: 12.5px;
		color: var(--faint);
		white-space: nowrap;
	}
	.fav {
		flex: none;
		width: 14px;
		height: 14px;
		fill: #d4a017;
	}
	.none {
		padding: 28px 10px;
		font-size: 14px;
		text-align: center;
		color: var(--muted);
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 16px;
		flex: none;
		padding: 10px 16px;
		border-top: 1px solid var(--line);
		font-size: 12.5px;
		color: var(--faint);
	}
	.foot span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.end {
		margin-left: auto;
	}
	@media (max-width: 640px) {
		.palette {
			top: 12px;
			max-height: calc(100dvh - 24px);
		}
		.cat,
		.foot {
			display: none;
		}
	}
</style>
