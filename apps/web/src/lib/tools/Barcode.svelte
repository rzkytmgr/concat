<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import ColorField from '#lib/components/ColorField.svelte';
	import { download, svgToPng } from '#lib/download.js';
	import { parseColor, toHex } from '@concat/core';

	const formats = [
		{ id: 'CODE128', name: 'Code 128', hint: 'Any ASCII text. The general-purpose choice for labels and shipping.', sample: 'CONCAT-2026' },
		{ id: 'EAN13', name: 'EAN-13', hint: '12 digits; the 13th, a check digit, is added for you. Retail products worldwide.', sample: '590123412345' },
		{ id: 'EAN8', name: 'EAN-8', hint: '7 digits plus a check digit. Small retail packages.', sample: '9638507' },
		{ id: 'UPC', name: 'UPC-A', hint: '11 digits plus a check digit. Retail in the US and Canada.', sample: '03600029145' },
		{ id: 'CODE39', name: 'Code 39', hint: 'A–Z, 0–9, space and - . $ / + %. Older industrial and ID badges.', sample: 'CONCAT 39' },
		{ id: 'ITF14', name: 'ITF-14', hint: '13 digits plus a check digit. Shipping cartons.', sample: '1540014128876' },
		{ id: 'codabar', name: 'Codabar', hint: 'Digits and - $ : / . +, with A–D start/stop letters. Libraries, blood banks.', sample: 'A40156B' },
		{ id: 'MSI', name: 'MSI Plessey', hint: 'Digits only. Warehouse shelves.', sample: '1234567' }
	];

	let format = $state('CODE128');
	let value = $state('CONCAT-2026');
	let barWidth = $state(2);
	let height = $state(90);
	let showText = $state(true);
	let fg = $state('#111111');
	let bg = $state('#ffffff');

	let holder: SVGSVGElement | undefined = $state();
	let valid = $state(true);
	let markup = $state('');
	let size = $state({ w: 0, h: 0 });

	const info = $derived(formats.find((f) => f.id === format)!);
	const safe = (c: string, fallback: string) => {
		try {
			return toHex(parseColor(c));
		} catch {
			return fallback;
		}
	};

	$effect(() => {
		const el = holder;
		const opts = {
			format,
			width: Math.max(1, Math.min(6, Number(barWidth) || 2)),
			height: Math.max(20, Math.min(300, Number(height) || 90)),
			displayValue: showText,
			lineColor: safe(fg, '#111111'),
			background: safe(bg, '#ffffff'),
			margin: 12,
			font: 'ui-monospace, monospace',
			fontSize: 16
		};
		const text = value;
		if (!el) return;
		let cancelled = false;
		import('jsbarcode').then(({ default: JsBarcode }) => {
			if (cancelled) return;
			let ok = true;
			try {
				el.innerHTML = '';
				JsBarcode(el, text, { ...opts, valid: (v: boolean) => (ok = v) });
			} catch {
				ok = false;
			}
			valid = ok && !!text;
			if (valid) {
				el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
				markup = el.outerHTML;
				size = { w: parseFloat(el.getAttribute('width') ?? '') || 0, h: parseFloat(el.getAttribute('height') ?? '') || 0 };
			} else {
				markup = '';
			}
		});
		return () => (cancelled = true);
	});

	function pick(id: string) {
		format = id;
		value = formats.find((f) => f.id === id)!.sample;
	}

	async function savePng() {
		download('barcode.png', await svgToPng(markup, size.w, size.h, 3));
	}
</script>

<div class="layout">
	<section class="card" aria-labelledby="bc-opts">
		<div class="card-head"><h2 class="card-title" id="bc-opts">Barcode</h2></div>
		<div class="card-body form">
			<div class="field">
				<label class="field-label" for="bc-format">Type</label>
				<Dropdown id="bc-format" variant="field" label="Type" value={format} onchange={(v) => pick(v)} options={formats.map((f) => ({ value: f.id, label: f.name }))} />
				<span class="field-help">{info.hint}</span>
			</div>
			<div class="field">
				<label class="field-label" for="bc-value">Value</label>
				<input id="bc-value" class="input is-data" bind:value spellcheck="false" autocomplete="off" />
			</div>
			<div class="two">
				<div class="field">
					<label class="field-label" for="bc-w">Bar width (px)</label>
					<input id="bc-w" class="input" type="number" min="1" max="6" bind:value={barWidth} />
				</div>
				<div class="field">
					<label class="field-label" for="bc-h">Height (px)</label>
					<input id="bc-h" class="input" type="number" min="20" max="300" bind:value={height} />
				</div>
			</div>
			<div class="two">
				<ColorField id="bc-fg" label="Bars" bind:value={fg} />
				<ColorField id="bc-bg" label="Background" bind:value={bg} />
			</div>
			<label class="switch"><input type="checkbox" bind:checked={showText} /> Show the value under the bars</label>
		</div>
	</section>

	<section class="card preview" aria-labelledby="bc-prev">
		<div class="card-head"><h2 class="card-title" id="bc-prev">Preview</h2></div>
		<div class="card-body">
			<div class="img" class:hidden={!valid}>
				<svg bind:this={holder} role="img" aria-label="Barcode for {value}"></svg>
			</div>
			{#if !valid}
				<p class="notice is-error" role="alert">“{value}” can’t be encoded as {info.name}. {info.hint}</p>
			{:else}
				<div class="actions">
					<button type="button" class="btn" disabled={!markup} onclick={() => download('barcode.svg', markup, 'image/svg+xml')}>Download SVG</button>
					<button type="button" class="btn" disabled={!markup} onclick={savePng}>Download PNG</button>
				</div>
			{/if}
		</div>
	</section>
</div>

<div class="notes">
	<p>
		Barcodes are drawn with <a href="https://github.com/lindell/JsBarcode" rel="noreferrer">JsBarcode</a>. For EAN, UPC
		and ITF-14 you can leave off the last digit and the check digit is calculated; if you type it and it’s wrong, the
		value is rejected.
	</p>
	<p>
		A real EAN or UPC number has to be licensed from GS1 before it goes on a product sold in shops. Scanners need dark
		bars on a light background and some empty space on both sides, so keep the margin and test a print before ordering
		thousands of labels.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 20px;
		align-items: start;
	}
	h2 {
		margin: 0;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	.preview {
		position: sticky;
		top: calc(var(--bar-h) + 20px);
	}
	.img {
		display: flex;
		justify-content: center;
		overflow-x: auto;
	}
	.img.hidden {
		display: none;
	}
	.img svg {
		max-width: 100%;
		height: auto;
		border-radius: var(--radius-sm);
		box-shadow: 0 0 0 1px var(--line);
	}
	.actions {
		display: flex;
		justify-content: center;
		gap: 8px;
		margin-top: 20px;
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.preview {
			position: static;
		}
	}
	@media (max-width: 640px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
