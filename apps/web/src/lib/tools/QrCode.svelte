<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { encode } from 'uqr';
	import ColorField from '#lib/components/ColorField.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { download, svgToPng } from '#lib/download.js';
	import { contrastRatio, parseColor, toHex } from '@concat/core';

	type Kind = 'text' | 'wifi' | 'email' | 'phone' | 'sms';

	let kind = $state<Kind>('text');
	let text = $state('https://example.com');
	let wifi = $state({ ssid: '', password: '', security: 'WPA', hidden: false });
	let email = $state({ to: '', subject: '', body: '' });
	let phone = $state('');
	let sms = $state({ to: '', body: '' });

	let ecc = $state<'L' | 'M' | 'Q' | 'H'>('M');
	let margin = $state(4);
	let fg = $state('#111111');
	let bg = $state('#ffffff');

	const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

	const payload = $derived.by(() => {
		switch (kind) {
			case 'text':
				return text;
			case 'wifi':
				if (!wifi.ssid) return '';
				return `WIFI:T:${wifi.security === 'nopass' ? 'nopass' : wifi.security};S:${wifiEscape(wifi.ssid)};${wifi.security === 'nopass' ? '' : `P:${wifiEscape(wifi.password)};`}${wifi.hidden ? 'H:true;' : ''};`;
			case 'email': {
				if (!email.to) return '';
				const q = new URLSearchParams();
				if (email.subject) q.set('subject', email.subject);
				if (email.body) q.set('body', email.body);
				const qs = q.toString().replace(/\+/g, '%20');
				return `mailto:${email.to.trim()}${qs ? '?' + qs : ''}`;
			}
			case 'phone':
				return phone.trim() ? `tel:${phone.replace(/[^\d+]/g, '')}` : '';
			case 'sms':
				return sms.to.trim() ? `SMSTO:${sms.to.replace(/[^\d+]/g, '')}:${sms.body}` : '';
		}
	});

	const encoded = $derived.by(() => {
		if (!payload) return { qr: null, error: '' };
		try {
			return { qr: encode(payload, { ecc, border: Math.max(0, Math.min(10, Math.floor(Number(margin)) || 0)) }), error: '' };
		} catch {
			return {
				qr: null,
				error: 'Too much data for a QR code at this error-correction level. Shorten it or pick a lower level.'
			};
		}
	});
	const qr = $derived(encoded.qr);
	const error = $derived(encoded.error);

	const hex = (c: string, fallback: string) => {
		try {
			return toHex(parseColor(c));
		} catch {
			return fallback;
		}
	};

	const svg = $derived.by(() => {
		if (!qr) return '';
		const n = qr.size;
		let d = '';
		qr.data.forEach((row, y) =>
			row.forEach((on, x) => {
				if (on) d += `M${x} ${y}h1v1h-1z`;
			})
		);
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${hex(bg, '#ffffff')}"/><path d="${d}" fill="${hex(fg, '#111111')}"/></svg>`;
	});

	const lowContrast = $derived.by(() => {
		try {
			return contrastRatio(parseColor(fg), parseColor(bg)) < 4;
		} catch {
			return false;
		}
	});

	async function savePng() {
		if (!qr) return;
		const blob = await svgToPng(svg, qr.size, qr.size, Math.max(8, Math.ceil(1024 / qr.size)));
		download('qr-code.png', blob);
	}
</script>

<div class="layout">
	<div class="col">
		<section class="card">
			<div class="card-head">
				<Segmented
					label="Content"
					size="sm"
					bind:value={kind}
					options={[
						{ value: 'text', label: 'Link or text' },
						{ value: 'wifi', label: 'Wi-Fi' },
						{ value: 'email', label: 'Email' },
						{ value: 'phone', label: 'Phone' },
						{ value: 'sms', label: 'SMS' }
					]}
				/>
			</div>
			<div class="card-body form">
				{#if kind === 'text'}
					<div class="field">
						<label class="field-label" for="qr-text">Link or text</label>
						<textarea id="qr-text" class="input area" rows="4" bind:value={text} spellcheck="false"></textarea>
					</div>
				{:else if kind === 'wifi'}
					<div class="field">
						<label class="field-label" for="qr-ssid">Network name</label>
						<input id="qr-ssid" class="input" bind:value={wifi.ssid} autocomplete="off" />
					</div>
					<div class="two">
						<div class="field">
							<label class="field-label" for="qr-sec">Security</label>
							<Dropdown
								id="qr-sec"
								variant="field"
								label="Security"
								bind:value={wifi.security}
								options={[
									{ value: 'WPA', label: 'WPA / WPA2 / WPA3' },
									{ value: 'WEP', label: 'WEP' },
									{ value: 'nopass', label: 'None' }
								]}
							/>
						</div>
						{#if wifi.security !== 'nopass'}
							<div class="field">
								<label class="field-label" for="qr-pass">Password</label>
								<input id="qr-pass" class="input" bind:value={wifi.password} autocomplete="off" spellcheck="false" />
							</div>
						{/if}
					</div>
					<label class="switch"><input type="checkbox" bind:checked={wifi.hidden} /> Hidden network</label>
				{:else if kind === 'email'}
					<div class="field">
						<label class="field-label" for="qr-to">To</label>
						<input id="qr-to" class="input" type="email" bind:value={email.to} placeholder="hello@example.com" />
					</div>
					<div class="field">
						<label class="field-label" for="qr-subj">Subject</label>
						<input id="qr-subj" class="input" bind:value={email.subject} />
					</div>
					<div class="field">
						<label class="field-label" for="qr-body">Message</label>
						<textarea id="qr-body" class="input area" rows="3" bind:value={email.body}></textarea>
					</div>
				{:else if kind === 'phone'}
					<div class="field">
						<label class="field-label" for="qr-tel">Phone number</label>
						<input id="qr-tel" class="input" type="tel" bind:value={phone} placeholder="+1 555 0100" />
					</div>
				{:else}
					<div class="field">
						<label class="field-label" for="qr-smsto">Phone number</label>
						<input id="qr-smsto" class="input" type="tel" bind:value={sms.to} />
					</div>
					<div class="field">
						<label class="field-label" for="qr-smsbody">Message</label>
						<textarea id="qr-smsbody" class="input area" rows="3" bind:value={sms.body}></textarea>
					</div>
				{/if}
			</div>
		</section>

		<section class="card">
			<div class="card-head"><h2 class="card-title">Style</h2></div>
			<div class="card-body form">
				<div class="two">
					<div class="field">
						<label class="field-label" for="qr-ecc">Error correction</label>
						<Dropdown
							id="qr-ecc"
							variant="field"
							label="Error correction"
							bind:value={ecc}
							options={[
								{ value: 'L', label: 'Low', note: 'Survives about 7% damage' },
								{ value: 'M', label: 'Medium', note: 'About 15%' },
								{ value: 'Q', label: 'Quartile', note: 'About 25%' },
								{ value: 'H', label: 'High', note: 'About 30%, room for a logo' }
							]}
						/>
					</div>
					<div class="field">
						<label class="field-label" for="qr-margin">Quiet zone (modules)</label>
						<input id="qr-margin" class="input" type="number" min="0" max="10" bind:value={margin} />
					</div>
				</div>
				<div class="two">
					<ColorField id="qr-fg" label="Foreground" bind:value={fg} />
					<ColorField id="qr-bg" label="Background" bind:value={bg} />
				</div>
				{#if lowContrast}<p class="warn">Low contrast between the two colors. Many scanners will struggle.</p>{/if}
			</div>
		</section>
	</div>

	<section class="card preview" aria-labelledby="qr-prev">
		<div class="card-head">
			<h2 class="card-title" id="qr-prev">QR code</h2>
			{#if qr}<span class="hint">Version {qr.version}, {qr.size}×{qr.size}</span>{/if}
		</div>
		<div class="card-body">
			{#if error}
				<p class="notice is-error" role="alert">{error}</p>
			{:else if svg}
				<div class="img" role="img" aria-label="QR code">{@html svg}</div>
				<div class="actions">
					<button type="button" class="btn" onclick={() => download('qr-code.svg', svg, 'image/svg+xml')}>Download SVG</button>
					<button type="button" class="btn" onclick={savePng}>Download PNG</button>
				</div>
				<p class="payload"><span>Encoded text</span><code>{payload}</code></p>
			{:else}
				<p class="empty">Fill in the details to make a code.</p>
			{/if}
		</div>
	</section>
</div>

<div class="notes">
	<p>
		Higher error correction lets a code survive smudges, a logo on top, or a bad print, at the cost of more modules for
		the same content. Medium suits screens and most print. Keep a quiet zone of at least 4 modules around the code and
		dark modules on a light background; inverted codes don’t scan on many phones.
	</p>
	<p>
		The Wi-Fi format is the one Android and iOS cameras understand; the password is inside the code in plain text, so
		anyone who can see the code can read it.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 20px;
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
	.area {
		height: auto;
		padding-top: 10px;
		padding-bottom: 10px;
		resize: vertical;
		line-height: 1.5;
	}
	.warn {
		margin: 0;
		font-size: 13.5px;
		color: var(--danger);
	}
	.preview {
		position: sticky;
		top: calc(var(--bar-h) + 20px);
	}
	.img {
		max-width: 320px;
		margin: 0 auto;
		border-radius: var(--radius-sm);
		overflow: hidden;
		box-shadow: 0 0 0 1px var(--line);
	}
	.img :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.actions {
		display: flex;
		justify-content: center;
		gap: 8px;
		margin-top: 20px;
	}
	.payload {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 20px 0 0;
		padding-top: 16px;
		border-top: 1px solid var(--line);
	}
	.payload span {
		font-size: 13px;
		color: var(--faint);
	}
	.payload code {
		font-family: var(--font-mono);
		font-size: 13px;
		word-break: break-all;
	}
	.empty {
		margin: 40px 0;
		text-align: center;
		color: var(--faint);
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
