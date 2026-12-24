<script lang="ts" module>
	export type TreeCommand = { open: boolean; n: number };

	const isBranch = (v: unknown): v is Record<string, unknown> | unknown[] => v !== null && typeof v === 'object';
	const IDENT = /^[A-Za-z_$][\w$]*$/;

	// JSONPath-style address for a child, e.g. $.tools[0].slug or $["odd key"].
	export function childPath(parent: string, key: string | number): string {
		if (typeof key === 'number') return `${parent}[${key}]`;
		return IDENT.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import JsonTree from './JsonTree.svelte';

	// One node of a collapsible JSON tree. Children render only while the node is open, so a
	// large document stays cheap until you dig into it. `command` opens or closes every node
	// (expand all / collapse all); `oncopy` gets a node's path when its copy button is used.
	let {
		value,
		name,
		path = '$',
		depth = 0,
		last = true,
		command,
		oncopy
	}: {
		value: unknown;
		name?: string | number;
		path?: string;
		depth?: number;
		last?: boolean;
		command?: TreeCommand;
		oncopy?: (path: string) => void;
	} = $props();

	const branch = $derived(isBranch(value));
	const array = $derived(Array.isArray(value));
	const entries = $derived(
		branch ? (array ? (value as unknown[]).map((v, i) => [i, v] as const) : Object.entries(value as object)) : []
	);

	// Starts open for the first two levels; after that it's the user's (or a command's) call.
	let open = $state(untrack(() => depth < 2));
	$effect(() => {
		if (command && command.n > 0) open = command.open;
	});

	const kind = (v: unknown) => (v === null ? 'null' : typeof v);
	const show = (v: unknown) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
</script>

<div class="jt-node" style:--depth={depth}>
	<div class="jt-row">
		{#if branch}
			<button type="button" class="jt-twist" class:jt-open={open} onclick={() => (open = !open)} aria-expanded={open} aria-label="{open ? 'Collapse' : 'Expand'} {name ?? 'root'}">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
			</button>
		{:else}
			<span class="jt-twist-space" aria-hidden="true"></span>
		{/if}
		{#if name !== undefined}
			<span class={typeof name === 'number' ? 'jt-index' : 'jt-key'}>{typeof name === 'number' ? name : JSON.stringify(name)}</span><span class="jt-punct">:&nbsp;</span>
		{/if}
		{#if branch}
			<button type="button" class="jt-brace" onclick={() => (open = !open)} tabindex="-1">
				{array ? '[' : '{'}{#if !open}<span class="jt-more">…</span>{array ? ']' : '}'}{/if}
			</button>
			<span class="jt-size">{entries.length} {array ? (entries.length === 1 ? 'item' : 'items') : entries.length === 1 ? 'key' : 'keys'}</span>
		{:else}
			<span class="jt-val {kind(value)}">{show(value)}</span>{#if !last}<span class="jt-punct">,</span>{/if}
		{/if}
		{#if oncopy}
			<button type="button" class="jt-copy" onclick={() => oncopy(path)} title="Copy path {path}" aria-label="Copy path {path}">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" /></svg>
			</button>
		{/if}
	</div>
	{#if branch && open}
		{#each entries as [k, v], i (k)}
			<JsonTree value={v} name={k} path={childPath(path, k)} depth={depth + 1} last={i === entries.length - 1} {command} {oncopy} />
		{/each}
		<div class="jt-row jt-close"><span class="jt-twist-space" aria-hidden="true"></span><span class="jt-punct">{array ? ']' : '}'}{#if !last},{/if}</span></div>
	{/if}
</div>

<style>
	.jt-node {
		font-family: var(--font-mono);
		font-size: 13.5px;
		line-height: 1.7;
	}
	.jt-row {
		display: flex;
		align-items: center;
		min-height: calc(1.7em);
		padding-left: calc(var(--depth) * 18px);
		border-radius: 4px;
		white-space: nowrap;
	}
	.jt-row:hover {
		background: var(--hover-soft);
	}
	.jt-close:hover {
		background: none;
	}
	.jt-twist,
	.jt-twist-space {
		flex: none;
		width: 18px;
		height: 18px;
		margin-right: 2px;
	}
	.jt-twist {
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.jt-twist svg {
		width: 12px;
		height: 12px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.12s ease;
	}
	.jt-twist.jt-open svg {
		transform: rotate(90deg);
	}
	.jt-twist:focus-visible,
	.jt-copy:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.jt-brace {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: var(--muted);
		cursor: pointer;
	}
	.jt-more {
		padding: 0 3px;
		color: var(--faint);
	}
	.jt-key {
		color: var(--syn-key);
	}
	.jt-index {
		color: var(--faint);
	}
	.jt-punct {
		color: var(--muted);
	}
	.jt-size {
		margin-left: 10px;
		font-family: var(--font-sans);
		font-size: 12px;
		color: var(--faint);
	}
	.jt-val.string {
		color: var(--syn-string);
	}
	.jt-val.number {
		color: var(--syn-number);
	}
	.jt-val.boolean,
	.jt-val.null {
		color: var(--syn-keyword);
	}
	.jt-copy {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		margin-left: 8px;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--faint);
		cursor: pointer;
		opacity: 0;
	}
	.jt-row:hover .jt-copy,
	.jt-copy:focus-visible {
		opacity: 1;
	}
	.jt-copy:hover {
		color: var(--text);
	}
	.jt-copy svg {
		width: 13px;
		height: 13px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
