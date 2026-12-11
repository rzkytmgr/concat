<script lang="ts">
	import { optimize } from 'svgo/browser';
	import { utf8Encode } from '@concat/core';
	import FileDrop, { type PickedFile } from '#lib/components/FileDrop.svelte';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import OutputCard from '#lib/components/OutputCard.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { formatBytes } from '#lib/image/client.js';

	let input = $state('');
	let name = $state('image');
	let precision = $state<'1' | '2' | '3' | '5'>('3');
	let multipass = $state(true);
	let pretty = $state(false);
	let keepIds = $state(false);
	let keepTitle = $state(true);
	let view = $state<'side' | 'code'>('side');
	let bg = $state<'check' | 'light' | 'dark'>('check');

	async function open(files: PickedFile[]) {
		const f = files[0]?.file;
		if (!f) return;
		input = await f.text();
		name = f.name.replace(/\.svg$/i, '') || 'image';
	}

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
	const url = (svg: string) => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '');
</script>

<FileDrop accept=".svg,image/svg+xml" onfiles={open} compact={!!input} title={input ? 'Open another SVG' : 'Choose an SVG file, drop it here, or paste its code below'} hint="Optimized in this tab with SVGO; nothing is uploaded." />

<div class="opts">
	<div class="field">
		<span class="field-label">Decimal places</span>
		<Segmented
			label="Decimal places"
			bind:value={precision}
			options={[
				{ value: '1', label: '1' },
				{ value: '2', label: '2' },
				{ value: '3', label: '3' },
				{ value: '5', label: '5' }
			]}
		/>
	</div>
	<div class="switches">
		<label class="switch"><input type="checkbox" bind:checked={multipass} /> Several passes</label>
		<label class="switch"><input type="checkbox" bind:checked={keepTitle} /> Keep title and description</label>
		<label class="switch"><input type="checkbox" bind:checked={keepIds} /> Keep IDs</label>
		<label class="switch"><input type="checkbox" bind:checked={pretty} /> Indent output</label>
	</div>
</div>

{#if result.output}
	<section class="card compare" aria-labelledby="svg-cmp">
		<div class="card-head">
			<h2 class="card-title" id="svg-cmp">
				{formatBytes(before)} → {formatBytes(after)}
				<span class="saved" class:neg={saved < 0}>{saved >= 0 ? `−${saved}%` : `+${-saved}%`}</span>
			</h2>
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
		</div>
		<div class="pair {bg}">
			<figure>
				<img src={url(input)} alt="Original" />
				<figcaption>Original</figcaption>
			</figure>
			<figure>
				<img src={url(result.output)} alt="Optimized" />
				<figcaption>Optimized</figcaption>
			</figure>
		</div>
	</section>
{/if}

<div class="io">
	<div class="card">
		<div class="card-head">
			<label class="card-title" for="svg-in">SVG code</label>
			<div class="card-actions">
				<button type="button" class="btn quiet" onclick={() => (input = '')} disabled={!input}>Clear</button>
			</div>
		</div>
		<CodeEditor id="svg-in" lang="xml" bind:value={input} placeholder={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">…</svg>'} />
	</div>
	<OutputCard
		id="svg-out"
		title="Optimized"
		lang="xml"
		value={result.output}
		error={result.error}
		filename="{name}.min.svg"
		mime="image/svg+xml"
		rows={16}
		placeholder="The optimized SVG appears here"
	/>
</div>

<div class="notes">
	<p>
		SVGO removes what a drawing program leaves behind (editor metadata, comments, hidden elements, default attribute
		values) and rewrites paths with shorter commands and fewer decimals. Check the side-by-side preview before saving: with
		1 decimal place small icons can shift visibly, while 3 is safe for almost everything.
	</p>
	<p>
		Scripts are always removed, and <code>width</code>/<code>height</code> are dropped in favor of the
		<code>viewBox</code>, so the SVG scales with CSS. Turn on “Keep IDs” if CSS, JavaScript or <code>&lt;use&gt;</code>
		elements elsewhere refer to them. The previews are drawn as images, so nothing inside the SVG can run.
	</p>
</div>

<style>
	.opts {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 14px 28px;
		margin: 20px 0;
	}
	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 22px;
		padding-bottom: 8px;
	}
	.compare {
		margin-bottom: 20px;
		overflow: hidden;
	}
	.saved {
		margin-left: 8px;
		color: var(--syn-string);
	}
	.saved.neg {
		color: var(--danger);
	}
	.pair {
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
		gap: 10px;
		margin: 0;
		padding: 24px;
	}
	figure + figure {
		border-left: 1px solid var(--line);
	}
	figure img {
		width: 100%;
		max-width: 280px;
		height: 200px;
		object-fit: contain;
	}
	figcaption {
		padding: 2px 10px;
		border-radius: 999px;
		background: var(--card);
		font-size: 12px;
		color: var(--muted);
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.io > :global(.card) {
		display: flex;
		flex-direction: column;
	}
	.io :global(.code-edit textarea) {
		min-height: 360px;
	}
	@media (max-width: 1000px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
