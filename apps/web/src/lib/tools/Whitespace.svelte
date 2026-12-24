<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { cleanWhitespace } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';

	let input = $state('');
	let trimLines = $state(true);
	let collapseSpaces = $state(true);
	let squeezeEmptyLines = $state(true);
	let removeEmptyLines = $state(false);
	let tabs = $state(0);
	let joinLines = $state(false);
	let removeAll = $state(false);

	const transform = (text: string) =>
		cleanWhitespace(text, {
			trimLines,
			collapseSpaces,
			squeezeEmptyLines,
			removeEmptyLines,
			tabsToSpaces: Number(tabs),
			joinLines,
			removeAll
		});

	const removed = $derived(input.trim() ? [...input].length - [...transform(input)].length : 0);

	// Text as it often arrives from a PDF or a web page: trailing spaces, tabs, runs of
	// spaces, a non-breaking space and too many empty lines.
	const SAMPLE = [
		'   Release notes   ',
		'',
		'',
		'',
		'The   text tools\tnow open in a\u00a0full-width   editor.   ',
		'\tEach tab is saved in this browser.',
		'',
		'',
		'',
		'',
		'Nothing  is   uploaded.    ',
		'   '
	].join('\n');
</script>

<Workspace
	id="ws"
	name="Whitespace cleaner"
	bind:input
	{transform}
	inputLabel="Text"
	outputLabel="Cleaned"
	accept="text/*,.txt,.md,.csv,.log"
	ext="txt"
	saveName={(base) => `${base}.clean.txt`}
	sample={SAMPLE}
	okLabel="Cleaned"
	extra={removed > 0 ? `${removed.toLocaleString()} ${removed === 1 ? 'character' : 'characters'} removed` : ''}
	placeholder="Paste text here, drop a file, or press Ctrl+O to open one"
	outputPlaceholder="The cleaned text appears here as you type"
>
	{#snippet toolbar()}
		<div class="opts" role="group" aria-label="Cleaning options">
			<div class="set" class:off={removeAll}>
				<label class="switch"><input type="checkbox" bind:checked={trimLines} disabled={removeAll} /> Trim lines</label>
				<label class="switch" title="Collapse repeated spaces into one"><input type="checkbox" bind:checked={collapseSpaces} disabled={removeAll} /> Collapse spaces</label>
				<label class="switch" title="At most one empty line in a row"><input type="checkbox" bind:checked={squeezeEmptyLines} disabled={removeAll || removeEmptyLines} /> One empty line</label>
				<label class="switch" title="Remove all empty lines"><input type="checkbox" bind:checked={removeEmptyLines} disabled={removeAll} /> No empty lines</label>
				<label class="switch" title="Join everything into one line"><input type="checkbox" bind:checked={joinLines} disabled={removeAll} /> Join lines</label>
				<span class="tabs">
					<span class="opt" aria-hidden="true">Tabs</span>
					<Dropdown
						label="Tabs"
						disabled={removeAll}
						bind:value={tabs}
						options={[
							{ value: 0, label: 'Keep tabs' },
							{ value: 2, label: '2 spaces' },
							{ value: 4, label: '4 spaces' },
							{ value: 8, label: '8 spaces' }
						]}
					/>
				</span>
			</div>
			<span class="sep" aria-hidden="true"></span>
			<label class="switch" title="Remove every whitespace character, including line breaks"><input type="checkbox" bind:checked={removeAll} /> Remove all whitespace</label>
		</div>
	{/snippet}
	{#snippet notes()}
		<p>
			Non-breaking spaces (<code>U+00A0</code>) and other Unicode spaces are treated as ordinary spaces when collapsing,
			which helps with text copied from web pages and PDFs.
		</p>
	{/snippet}
</Workspace>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 22px;
		min-height: 44px;
		padding: 6px 20px;
	}
	.set {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 22px;
	}
	.off {
		opacity: 0.45;
	}
	.switch {
		font-size: 13.5px;
		white-space: nowrap;
	}
	.tabs {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.opt {
		font-size: 13px;
		color: var(--muted);
	}
	.sep {
		width: 1px;
		height: 18px;
		background: var(--line);
	}
</style>
