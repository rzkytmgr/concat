<script lang="ts">
	import { cardBrands, detectBrand, formatCardNumber, generateCard, luhnValid, type TestCard } from '@concat/core';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';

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

	const ext: Record<Format, string> = { csv: 'csv', tsv: 'tsv', semicolon: 'csv', pipe: 'txt', json: 'json', numbers: 'txt' };
	const mime: Record<Format, string> = { csv: 'text/csv', tsv: 'text/tab-separated-values', semicolon: 'text/csv', pipe: 'text/plain', json: 'application/json', numbers: 'text/plain' };
	const noHeader = $derived(format === 'json' || format === 'numbers');
</script>

<GeneratorWorkspace
	id="cc"
	name="Fake card generator"
	{output}
	lang={format === 'json' ? 'json' : 'plain'}
	fileName="test-cards-{brand}.{ext[format]}"
	mime={mime[format]}
	outputLabel="Cards"
	okLabel="{amount.toLocaleString()} {brandName} {amount === 1 ? 'card' : 'cards'}"
	sideLabel="Brand and checker"
>
	{#snippet actions()}
		<button type="button" class="ws-mb" onclick={() => roll++} title="Generate a new set of cards">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
			New cards
		</button>
	{/snippet}

	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Format</span>
		<Dropdown label="Format" bind:value={format} options={formats} />
		<label class="opt-label" for="cc-count">Cards</label>
		<input id="cc-count" class="ws-input num" type="number" min="1" max="1000" bind:value={count} />
	{/snippet}

	{#snippet side()}
		<section class="side-section" aria-labelledby="cc-brand">
			<h2 id="cc-brand">Brand</h2>
			<div class="brands" role="radiogroup" aria-labelledby="cc-brand">
				{#each cardBrands as b (b.id)}
					<label class="ws-check">
						<input type="radio" name="cc-brand" value={b.id} bind:group={brand} />
						<span class="bname">{b.name}</span>
						<span class="blen">{b.length} digits</span>
					</label>
				{/each}
			</div>
		</section>
		<section class="side-section" aria-labelledby="cc-opts">
			<h2 id="cc-opts">Columns</h2>
			<label class="switch" class:off={noHeader}>
				<input type="checkbox" bind:checked={header} disabled={noHeader} /> Header row
			</label>
			<label class="switch"><input type="checkbox" bind:checked={spaced} /> Group digits</label>
		</section>
		<section class="side-section" aria-labelledby="cc-check-h">
			<h2 id="cc-check-h">Check a number</h2>
			<input id="cc-check" class="ws-input check" bind:value={check} placeholder="4242 4242 4242 4242" inputmode="numeric" autocomplete="off" spellcheck="false" aria-labelledby="cc-check-h" />
			{#if verdict}
				{#if 'brand' in verdict}
					<ul class="result">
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
					<p class="bad msg" role="alert">{verdict.text}</p>
				{/if}
			{/if}
		</section>
	{/snippet}

	{#snippet notes()}
	<p>
		These numbers have a real brand prefix, the right length and a valid Luhn check digit, so a form’s format
		validation accepts them. There is no account behind any of them and a live payment processor declines them.
	</p>
	<p>
		To test an actual checkout, use the numbers your payment provider documents for its test mode (Stripe’s
		<code>4242 4242 4242 4242</code>, for example); those trigger specific outcomes like a decline or 3-D Secure,
		which random numbers can’t.
	</p>
	{/snippet}
</GeneratorWorkspace>

<style>
	.num {
		width: 80px;
	}
	.brands {
		margin: 0 -8px;
	}
	.bname {
		flex: 1;
	}
	.blen {
		font-family: var(--font-mono);
		font-size: 12px;
		color: var(--faint);
	}
	.switch {
		font-size: 13.5px;
	}
	.off {
		opacity: 0.45;
	}
	.check {
		width: 100%;
		height: 36px;
	}
	.result {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13.5px;
	}
	.result li {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.result span {
		color: var(--faint);
	}
	.result strong {
		font-weight: 600;
		text-align: right;
	}
	.msg {
		margin: 0;
		font-size: 13px;
	}
	.bad {
		color: var(--danger);
	}
</style>
