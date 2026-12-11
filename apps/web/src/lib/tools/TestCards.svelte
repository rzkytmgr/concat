<script lang="ts">
	import CodeView from '#lib/components/CodeView.svelte';
	import { cardBrands, detectBrand, formatCardNumber, generateCard, luhnValid, type TestCard } from '@concat/core';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';

	type Format = 'csv' | 'tsv' | 'semicolon' | 'pipe' | 'json' | 'numbers';

	const formats: { value: Format; label: string; note: string; sep?: string }[] = [
		{ value: 'csv', label: 'CSV', note: 'Comma separated', sep: ',' },
		{ value: 'tsv', label: 'TSV', note: 'Tab separated, pastes into spreadsheets', sep: '\t' },
		{ value: 'semicolon', label: 'Semicolon', note: 'For Excel in comma-decimal locales', sep: ';' },
		{ value: 'pipe', label: 'Pipe', note: 'number | expiry | cvc', sep: ' | ' },
		{ value: 'json', label: 'JSON', note: 'Array of objects' },
		{ value: 'numbers', label: 'Numbers only', note: 'One per line' }
	];

	let brand = $state('visa');
	let count = $state(8);
	let format = $state<Format>('csv');
	let header = $state(true);
	let spaced = $state(false);
	let roll = $state(0);
	let cards = $state<TestCard[]>([]);

	const amount = $derived(Math.min(1000, Math.max(1, Math.floor(Number(count)) || 1)));

	$effect(() => {
		void roll;
		cards = Array.from({ length: amount }, () => generateCard(brand));
	});

	const show = (n: string) => (spaced ? formatCardNumber(n) : n);
	const current = $derived(formats.find((f) => f.value === format)!);
	const brandName = $derived(cardBrands.find((b) => b.id === brand)?.name ?? brand);

	const quote = (v: string, sep: string) => (v.includes(sep.trim() || sep) || v.includes('"') ? `"${v.replaceAll('"', '""')}"` : v);

	const output = $derived.by(() => {
		if (format === 'json') {
			return JSON.stringify(
				cards.map((c) => ({ brand: brandName, number: show(c.number), expiry: c.expiry, cvc: c.cvc })),
				null,
				2
			);
		}
		if (format === 'numbers') return cards.map((c) => show(c.number)).join('\n');
		const sep = current.sep!;
		const rows = cards.map((c) => [show(c.number), c.expiry, c.cvc].map((v) => quote(v, sep)).join(sep));
		return (header ? [['number', 'expiry', 'cvc'].join(sep), ...rows] : rows).join('\n');
	});

	let check = $state('');
	const verdict = $derived.by(() => {
		const digits = check.replace(/[\s-]/g, '');
		if (!digits) return null;
		if (/\D/.test(digits)) return { ok: false, text: 'Only digits, spaces and dashes.' };
		const b = detectBrand(digits);
		const luhn = luhnValid(digits);
		const lengthOk = b ? digits.length === b.length : digits.length >= 12 && digits.length <= 19;
		return {
			ok: luhn && lengthOk,
			brand: b?.name ?? 'Unknown brand',
			luhn,
			lengthOk,
			length: digits.length,
			expected: b?.length
		};
	});
</script>

<div class="toolbar">
	<Dropdown label="Brand" align="start" bind:value={brand} options={cardBrands.map((b) => ({ value: b.id, label: b.name }))} />
	<Dropdown label="Format" align="start" bind:value={format} options={formats} />
	<label class="switch" class:off={format === 'json' || format === 'numbers'}>
		<input type="checkbox" bind:checked={header} disabled={format === 'json' || format === 'numbers'} /> Header row
	</label>
	<label class="switch"><input type="checkbox" bind:checked={spaced} /> Group digits</label>
</div>

<div class="card">
	<div class="card-head">
		<div class="count">
			<label class="card-title" for="cc-count">How many</label>
			<input id="cc-count" class="input" type="number" min="1" max="1000" bind:value={count} />
		</div>
		<div class="card-actions">
			<button type="button" class="btn" onclick={() => roll++}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
				Regenerate
			</button>
			<CopyButton value={output} label="Copy all" />
		</div>
	</div>
	{#if format === 'json'}
		<CodeView lang="json" value={output} label="Generated test cards" rows={Math.min(16, Math.max(5, output.split('\n').length))} />
	{:else}
		<textarea
			class="editor is-data"
			value={output}
			readonly
			spellcheck="false"
			aria-label="Generated test cards"
			rows={Math.min(16, Math.max(5, output.split('\n').length))}
		></textarea>
	{/if}
</div>

<section class="card checker">
	<div class="card-head">
		<label class="card-title" for="cc-check">Check a number</label>
	</div>
	<div class="card-body">
		<input id="cc-check" class="input is-data" bind:value={check} placeholder="4242 4242 4242 4242" inputmode="numeric" autocomplete="off" spellcheck="false" />
		{#if verdict}
			{#if 'brand' in verdict}
				<ul class="result" class:ok={verdict.ok}>
					<li><span>Brand</span><strong>{verdict.brand}</strong></li>
					<li><span>Luhn check</span><strong class:bad={!verdict.luhn}>{verdict.luhn ? 'Passes' : 'Fails'}</strong></li>
					<li>
						<span>Length</span>
						<strong class:bad={!verdict.lengthOk}>
							{verdict.length} digits{verdict.expected && !verdict.lengthOk ? `, expected ${verdict.expected}` : ''}
						</strong>
					</li>
				</ul>
			{:else}
				<p class="notice is-error" role="alert">{verdict.text}</p>
			{/if}
		{/if}
	</div>
</section>

<div class="notes">
	<p>
		These numbers have a real brand prefix, the right length and a valid Luhn check digit, so a form’s format
		validation accepts them. There is no account behind any of them and a live payment processor declines them.
	</p>
	<p>
		To test an actual checkout, use the numbers your payment provider documents for its test mode (Stripe’s
		<code>4242 4242 4242 4242</code>, for example); those trigger specific outcomes like a decline or 3-D Secure,
		which random numbers can’t.
	</p>
</div>

<style>
	.count {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.count .input {
		width: 96px;
		height: 34px;
	}
	.editor {
		min-height: 0;
		resize: none;
	}
	.off {
		opacity: 0.45;
	}
	.checker {
		margin-top: 24px;
	}
	.result {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 40px;
		margin: 18px 0 0;
		padding: 0;
		list-style: none;
	}
	.result li {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.result span {
		font-size: 13px;
		color: var(--faint);
	}
	.result strong {
		font-weight: 600;
	}
	.bad {
		color: var(--danger);
	}
</style>
