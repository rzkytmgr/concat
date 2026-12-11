<script lang="ts">
	import CopyButton from './CopyButton.svelte';

	let {
		rows,
		mono = true,
		stacked = false,
		empty = 'Nothing yet'
	}: {
		rows: { name: string; note?: string; value: string; error?: string }[];
		mono?: boolean;
		stacked?: boolean;
		empty?: string;
	} = $props();
</script>

<dl class:stacked>
	{#each rows as row (row.name)}
		<div class="row">
			<dt>
				<span class="name">{row.name}</span>
				{#if row.note}<span class="note">{row.note}</span>{/if}
			</dt>
			<dd class="value" class:mono class:err={row.error}>
				{#if row.error}{row.error}{:else if row.value}<code>{row.value}</code>{:else}<span class="empty">{empty}</span>{/if}
			</dd>
			<dd class="copy"><CopyButton value={row.error ? '' : row.value} label="Copy {row.name}" compact /></dd>
		</div>
	{/each}
</dl>

<style>
	dl {
		margin: 0;
	}
	.row {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px 28px;
		padding: 14px 16px 14px 24px;
	}
	.row + .row {
		border-top: 1px solid var(--line);
	}
	dt {
		display: flex;
		flex-direction: column;
	}
	.name {
		font-size: 14.5px;
		font-weight: 600;
	}
	.note {
		font-size: 13px;
		color: var(--faint);
	}
	dd {
		margin: 0;
	}
	.value {
		min-height: 42px;
		padding: 9px 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
		box-shadow: inset 0 0 0 1px var(--line);
		font-size: 15px;
		overflow-wrap: anywhere;
	}
	code {
		font-family: inherit;
		user-select: all;
	}
	.mono code {
		font-family: var(--font-mono);
		font-size: 14px;
		line-height: 1.7;
		word-break: break-all;
	}
	.empty {
		color: var(--faint);
	}
	.err {
		color: var(--danger);
		font-size: 14px;
	}
	.stacked .row {
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 8px 12px;
		padding: 14px 16px 16px 20px;
	}
	.stacked .value {
		grid-column: 1 / -1;
		grid-row: 2;
	}
	.stacked dt {
		flex-direction: row;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 2px 10px;
	}
	@media (max-width: 760px) {
		.row {
			grid-template-columns: minmax(0, 1fr) auto;
			padding: 14px 12px 16px 18px;
		}
		.value {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}
</style>
