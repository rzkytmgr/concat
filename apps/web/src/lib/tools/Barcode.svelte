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

<div class="ws">
	<div class="ws-menubar" role="toolbar" aria-label="Barcode generator">
		<div class="ws-group">
			<button type="button" class="ws-mb" onclick={() => download('barcode.svg', markup, 'image/svg+xml')} disabled={!markup || !valid} title="Download as SVG, sharp at any size">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save SVG
			</button>
			<button type="button" class="ws-mb" onclick={savePng} disabled={!markup || !valid} title="Download as PNG at 3× size">
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" /></svg>
				Save PNG
			</button>
			<span class="ws-sep" aria-hidden="true"></span>
			<button type="button" class="ws-mb" onclick={() => (value = info.sample)} title="Put a valid example for this type in the value">Sample</button>
		</div>
		<div class="ws-group ws-options">
			<span class="opt-label" aria-hidden="true">Type</span>
			<Dropdown id="bc-format" label="Type" value={format} onchange={(v) => pick(v)} options={formats.map((f) => ({ value: f.id, label: f.name }))} />
		</div>
	</div>

	<div class="body">
		<section class="ws-pane stage" aria-labelledby="bc-prev">
			<h2 class="sr" id="bc-prev">Preview</h2>
			<div class="img" class:hidden={!valid}>
				<svg bind:this={holder} role="img" aria-label="Barcode for {value}"></svg>
			</div>
			{#if !valid}
				<p class="ws-alert" role="alert">“{value}” can’t be encoded as {info.name}. {info.hint}</p>
			{/if}
		</section>

		<aside class="side ws-side" aria-label="Barcode settings">
			<section class="side-section form" aria-labelledby="bc-val">
				<h2 id="bc-val">{info.name}</h2>
				<input id="bc-value" class="input is-data" bind:value spellcheck="false" autocomplete="off" aria-label="Value" />
				<p class="help">{info.hint}</p>
			</section>
			<section class="side-section form" aria-labelledby="bc-size">
				<h2 id="bc-size">Size</h2>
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
				<label class="switch"><input type="checkbox" bind:checked={showText} /> Show the value under the bars</label>
			</section>
			<section class="side-section form" aria-labelledby="bc-color">
				<h2 id="bc-color">Colors</h2>
				<div class="two">
					<ColorField id="bc-fg" label="Bars" bind:value={fg} />
					<ColorField id="bc-bg" label="Background" bind:value={bg} />
				</div>
			</section>
		</aside>
	</div>

	<footer class="ws-status">
		<span class="ws-state" class:ok={valid && !!markup} class:bad={!valid}>
			<span class="ws-dot" aria-hidden="true"></span>
			{valid ? info.name : `Not valid ${info.name}`}
		</span>
		{#if valid && size.w}
			<span class="ws-counts">
				<span>{[...value].length} characters</span>
				<span>{Math.round(size.w)} × {Math.round(size.h)} px</span>
			</span>
		{/if}
		<span class="ws-local">Made in this tab · nothing is uploaded</span>
	</footer>
</div>

<div class="ws-notes">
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
</div>

<style>
	.ws-mb svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		flex: 1;
		min-height: 0;
	}
	.stage {
		align-items: center;
		justify-content: center;
		gap: 20px;
		padding: 32px;
		overflow: auto;
		background: repeating-conic-gradient(var(--well) 0 25%, var(--card) 0 50%) 0 0 / 16px 16px;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.img {
		display: flex;
		max-width: 100%;
		overflow-x: auto;
	}
	.img.hidden {
		display: none;
	}
	.img svg {
		max-width: 100%;
		height: auto;
		border-radius: var(--radius-sm);
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.stage .ws-alert {
		max-width: 520px;
	}
	.side {
		border-left: 1px solid var(--line);
		background: var(--card);
	}
	.form {
		gap: 14px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	.help {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
	@media (max-width: 960px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(260px, 1fr) auto;
		}
		.side {
			border-left: 0;
			border-top: 1px solid var(--line);
		}
	}
</style>
