<script lang="ts">
	import { optimize } from 'svgo/browser';
	import { utf8Encode } from '@concat/core';
	import Workspace from '#lib/components/Workspace.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { formatBytes } from '#lib/image/client.js';

	let input = $state('');
	let precision = $state<'1' | '2' | '3' | '5'>('3');
	let multipass = $state(true);
	let pretty = $state(false);
	let keepIds = $state(false);
	let keepTitle = $state(true);
	let view = $state<'preview' | 'code'>('preview');
	let bg = $state<'check' | 'light' | 'dark'>('check');

	const result = $derived.by(() => {
		if (!input.trim()) return { output: '', error: '' };
		if (!/<svg[\s>]/i.test(input)) return { output: '', error: 'This doesn’t contain an <svg> element.' };
		try {
			const r = optimize(input, {
				multipass,
				floatPrecision: Number(precision),
				js2svg: { pretty, indent: 2 },
				plugins: [
					{
						name: 'preset-default',
						params: {
							overrides: {
								cleanupIds: keepIds ? false : {},
								removeDesc: keepTitle ? false : { removeAny: true }
							}
						}
					},
					'removeScripts',
					'removeDimensions',
					...(keepTitle ? [] : ['removeTitle' as const])
				]
			} as Parameters<typeof optimize>[1]);
			return { output: r.data, error: '' };
		} catch (e) {
			const msg = (e as Error).message.split('\n')[0];
			return { output: '', error: `Couldn’t read the SVG: ${msg}` };
		}
	});

	const before = $derived(utf8Encode(input).length);
	const after = $derived(utf8Encode(result.output).length);
	const saved = $derived(before && result.output ? Math.round((1 - after / before) * 100) : 0);
	const saving = $derived(
		result.output ? `${formatBytes(before)} → ${formatBytes(after)} (${saved >= 0 ? `−${saved}` : `+${-saved}`}%)` : ''
	);

	// A small icon as a drawing program saves it: metadata, comments, long decimals.
	const SAMPLE = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with a vector editor -->
<svg
   width="64"
   height="64"
   viewBox="0 0 64 64"
   version="1.1"
   id="svg8"
   xmlns="http://www.w3.org/2000/svg"
   xmlns:svg="http://www.w3.org/2000/svg">
  <title id="title1">Cat face</title>
  <metadata id="metadata5">
    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description about="" /></rdf:RDF>
  </metadata>
  <defs id="defs2" />
  <g id="layer1" style="display:inline;opacity:1">
    <path id="path10" style="fill:#111111;fill-opacity:1;stroke:none;stroke-width:1.00000000" d="M 12.000000,8.0000000 L 22.500000,18.250000 C 25.333333,17.416667 28.666667,17.000000 32.000000,17.000000 C 35.333333,17.000000 38.666667,17.416667 41.500000,18.250000 L 52.000000,8.0000000 L 54.000000,30.000000 C 55.250000,32.666667 56.000000,35.500000 56.000000,38.500000 C 56.000000,50.375000 45.250000,58.000000 32.000000,58.000000 C 18.750000,58.000000 8.0000000,50.375000 8.0000000,38.500000 C 8.0000000,35.500000 8.7500000,32.666667 10.000000,30.000000 Z" />
    <circle id="circle12" style="fill:#ffffff;fill-opacity:1;stroke:none" cx="23.500000" cy="37.000000" r="3.5000000" />
    <circle id="circle14" style="fill:#ffffff;fill-opacity:1;stroke:none" cx="40.500000" cy="37.000000" r="3.5000000" />
    <rect id="rect16" style="display:none" x="0" y="0" width="10" height="10" />
  </g>
</svg>
`;

	const url = (svg: string) => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '');
</script>

<Workspace
	id="svg"
	name="SVG optimizer"
	bind:input
	{result}
	inputLang="xml"
	outputLang="xml"
	inputLabel="SVG"
	outputLabel="Output"
	accept=".svg,image/svg+xml"
	ext="svg"
	mime="image/svg+xml"
	saveName={(base) => `${base}.min.svg`}
	sample={SAMPLE}
	okLabel="Optimized"
	errorLabel="Could not optimize"
	extra={saving}
	placeholder="Paste SVG code here, drop a .svg file, or press Ctrl+O to open one"
	outputPlaceholder="The optimized SVG appears here as you type"
	outputBody={view === 'preview' ? previewBody : undefined}
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Decimals</span>
		<Segmented
			label="Decimal places"
			size="sm"
			bind:value={precision}
			options={[
				{ value: '1', label: '1' },
				{ value: '2', label: '2' },
				{ value: '3', label: '3' },
				{ value: '5', label: '5' }
			]}
		/>
		<label class="switch" title="Run the optimizer several times until nothing more shrinks"><input type="checkbox" bind:checked={multipass} /> Multipass</label>
		<label class="switch" title="Keep the title and description elements"><input type="checkbox" bind:checked={keepTitle} /> Keep title</label>
		<label class="switch" title="Keep IDs that CSS, JavaScript or use elements refer to"><input type="checkbox" bind:checked={keepIds} /> Keep IDs</label>
		<label class="switch" title="Indent the output instead of one line"><input type="checkbox" bind:checked={pretty} /> Indent</label>
	{/snippet}

	{#snippet outputTools({ result, useOutput })}
		<Segmented
			label="Show"
			size="sm"
			bind:value={view}
			options={[
				{ value: 'preview', label: 'Preview' },
				{ value: 'code', label: 'Code' }
			]}
		/>
		{#if view === 'preview'}
			<span class="push"></span>
			<Segmented
				label="Background"
				size="sm"
				bind:value={bg}
				options={[
					{ value: 'check', label: 'Checker' },
					{ value: 'light', label: 'Light' },
					{ value: 'dark', label: 'Dark' }
				]}
			/>
		{:else}
			<button type="button" class="link push" onclick={useOutput} disabled={!result.output || result.output === input} title="Replace the input with this result">
				Use as input
			</button>
		{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		SVGO removes what a drawing program leaves behind (editor metadata, comments, hidden elements, default attribute
		values) and rewrites paths with shorter commands and fewer decimals. Check the preview before saving: with
		1 decimal place small icons can shift visibly, while 3 is safe for almost everything.
	</p>
	<p>
		Scripts are always removed, and <code>width</code>/<code>height</code> are dropped in favor of the
		<code>viewBox</code>, so the SVG scales with CSS. Turn on “Keep IDs” if CSS, JavaScript or <code>&lt;use&gt;</code>
		elements elsewhere refer to them. The previews are drawn as images, so nothing inside the SVG can run.
	</p>
	{/snippet}
</Workspace>

{#snippet previewBody()}
	<div class="pair {bg}" role="region" aria-label="Original and optimized side by side">
		{#if result.output}
			<figure>
				<img src={url(input)} alt="Original" />
				<figcaption>Original · {formatBytes(before)}</figcaption>
			</figure>
			<figure>
				<img src={url(result.output)} alt="Optimized" />
				<figcaption>Optimized · {formatBytes(after)}</figcaption>
			</figure>
		{:else}
			<p class="empty">The original and optimized drawings appear here side by side.</p>
		{/if}
	</div>
{/snippet}

<style>
	.push {
		margin-left: auto;
	}
	.pair {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.pair.check {
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.pair.light {
		background: #fff;
	}
	.pair.dark {
		background: #1a1a1a;
	}
	figure {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		min-height: 0;
		margin: 0;
		padding: 28px 24px 20px;
	}
	figure + figure {
		border-left: 1px solid var(--line);
	}
	figure img {
		flex: 1;
		min-height: 0;
		width: 100%;
		max-width: 420px;
		max-height: 420px;
		object-fit: contain;
	}
	figcaption {
		padding: 2px 10px;
		border-radius: 999px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		font-size: 12px;
		color: var(--muted);
	}
	.empty {
		grid-column: 1 / -1;
		margin: 16px 20px;
		font-size: 13.5px;
		color: var(--faint);
	}
</style>
