<script lang="ts">
	import { decodeJwt, relativeTime } from '@concat/core';
	import CodeView from '#lib/components/CodeView.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Workspace from '#lib/components/Workspace.svelte';
	import { escapeHtml } from '#lib/highlight.js';

	let token = $state('');
	let now = $state(Date.now());

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 15_000);
		return () => clearInterval(t);
	});

	const decoded = $derived.by(() => {
		if (!token.trim()) return null;
		try {
			return { ok: true as const, jwt: decodeJwt(token, now) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	});
	const jwt = $derived(decoded?.ok ? decoded.jwt : null);

	const headerJson = $derived(jwt ? JSON.stringify(jwt.header, null, 2) : '');
	const payloadText = $derived(jwt ? (jwt.payloadIsJson ? JSON.stringify(jwt.payload, null, 2) : String(jwt.payload ?? '')) : '');

	function render(value: string): string {
		const parts = value.split('.');
		if (parts.length < 2) return escapeHtml(value);
		return parts.map((p, i) => `<span class="jwt-p${Math.min(i, 3)}">${escapeHtml(p)}</span>`).join('<span class="jwt-dot">.</span>');
	}

	const CLAIMS: Record<string, string> = {
		iss: 'Issuer: who created the token',
		sub: 'Subject: who the token is about, usually a user ID',
		aud: 'Audience: who the token is meant for',
		exp: 'Expires at',
		nbf: 'Not valid before',
		iat: 'Issued at',
		jti: 'Token ID, used to stop replays',
		auth_time: 'When the user signed in',
		azp: 'Authorized party: the client the token was issued to',
		scope: 'Permissions granted',
		scp: 'Permissions granted',
		nonce: 'Value that ties the token to one sign-in request',
		sid: 'Session ID',
		email: 'E-mail address',
		email_verified: 'Whether the e-mail address was confirmed',
		name: 'Full name',
		preferred_username: 'Username',
		roles: 'Roles',
		groups: 'Groups',
		tid: 'Tenant ID',
		client_id: 'Client ID'
	};
	const HEADER: Record<string, string> = {
		alg: 'Signing algorithm',
		typ: 'Token type',
		kid: 'Key ID: which key signed it',
		cty: 'Content type',
		jku: 'URL of the signing key set',
		x5t: 'Certificate thumbprint',
		enc: 'Encryption algorithm'
	};

	const fmtDate = (ms: number) =>
		new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' });

	const claims = $derived(
		jwt && jwt.payloadIsJson && jwt.payload && typeof jwt.payload === 'object' && !Array.isArray(jwt.payload)
			? Object.entries(jwt.payload as Record<string, unknown>)
			: []
	);
	const timeOf = (k: string) => jwt?.times.find((t) => t.claim === k);
	const show = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

	const exp = $derived(jwt?.times.find((t) => t.claim === 'exp'));
	const nbf = $derived(jwt?.times.find((t) => t.claim === 'nbf'));
	const status = $derived.by(() => {
		if (!jwt || jwt.kind === 'jwe') return null;
		if (jwt.status === 'expired' && exp) return { tone: 'bad', text: `Expired ${relativeTime(exp.ms, now)}`, sub: fmtDate(exp.ms) };
		if (jwt.status === 'not-yet' && nbf) return { tone: 'warn', text: `Not valid yet, starts ${relativeTime(nbf.ms, now)}`, sub: fmtDate(nbf.ms) };
		if (jwt.status === 'valid' && exp) return { tone: 'ok', text: `Not expired, ends ${relativeTime(exp.ms, now)}`, sub: fmtDate(exp.ms) };
		return { tone: 'warn', text: 'No expiry time', sub: 'The token has no "exp" claim.' };
	});

	const result = $derived({ output: decoded?.ok ? payloadText : '', error: decoded && !decoded.ok ? decoded.error : '' });
	const SAMPLE =
		'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjIwMjYta2V5LTEifQ.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJzdWIiOiJ1c2VyXzQyIiwiYXVkIjoiZXhhbXBsZS1hcGkiLCJuYW1lIjoiSmFuZSBEb2UiLCJlbWFpbCI6ImphbmVAZXhhbXBsZS5jb20iLCJyb2xlcyI6WyJlZGl0b3IiXSwiaWF0IjoxNzk4MDcwNDAwLCJleHAiOjE4MzAwMDAwMDB9.bm90LWEtcmVhbC1zaWduYXR1cmUtanVzdC1hLXNhbXBsZSEh';
</script>

<Workspace
	id="jwt"
	name="JWT decoder"
	bind:input={token}
	{result}
	inputLabel="Token"
	outputLabel="Decoded"
	inputRender={render}
	placeholder="Paste a token, with or without “Bearer”, drop a file, or press Ctrl+O"
	accept="text/*,.txt,.jwt"
	ext="json"
	mime="application/json"
	saveName={(base) => `${base}.payload.json`}
	wrapLines
	sample={SAMPLE}
	okLabel={jwt?.kind === 'jwe' ? 'Encrypted token (JWE)' : status ? status.text : 'Decoded'}
	errorLabel="Not a JWT"
	extra={jwt?.header.alg ? `Signed with ${String(jwt.header.alg)}` : ''}
>
	{#snippet outputTools()}
		{#if jwt}<span class="push">{jwt.kind === 'jwe' ? 'JWE' : 'JWS'} · {Object.keys(jwt.header).length} header fields{claims.length ? ` · ${claims.length} claims` : ''}</span>{/if}
	{/snippet}

	{#snippet outputBody()}
		<div class="decoded">
			{#if jwt}
				{#if status}
					<div class="status {status.tone}" role="status">
						<strong>{status.text}</strong>
						<span>{status.sub}</span>
					</div>
				{/if}
				{#if jwt.warnings.length}
					<ul class="warnings">
						{#each jwt.warnings as w (w)}<li>{w}</li>{/each}
					</ul>
				{/if}

				<section class="part" aria-labelledby="jwt-h">
					<div class="part-head">
						<h2 id="jwt-h"><span class="dot p0"></span>Header</h2>
						<CopyButton value={headerJson} label="Copy" compact />
					</div>
					<CodeView value={headerJson} lang="json" label="Header" rows={headerJson.split('\n').length} />
					<table class="claims">
						<tbody>
							{#each Object.entries(jwt.header) as [k, v] (k)}
								<tr>
									<th><code>{k}</code></th>
									<td>{show(v)}{#if HEADER[k]}<span class="what">{HEADER[k]}</span>{/if}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</section>

				<section class="part" aria-labelledby="jwt-p">
					<div class="part-head">
						<h2 id="jwt-p"><span class="dot p1"></span>Payload</h2>
						{#if jwt.kind === 'jws'}<CopyButton value={payloadText} label="Copy" compact />{/if}
					</div>
					{#if jwt.kind === 'jwe'}
						<p class="empty">Encrypted. Only the holder of the key can read it.</p>
					{:else}
						<CodeView value={payloadText} lang={jwt.payloadIsJson ? 'json' : 'plain'} label="Payload" rows={Math.min(24, payloadText.split('\n').length)} />
						{#if claims.length}
							<table class="claims">
								<tbody>
									{#each claims as [k, v] (k)}
										{@const t = timeOf(k)}
										<tr>
											<th><code>{k}</code></th>
											<td>
												{#if t}
													{fmtDate(t.ms)} <span class="rel">({relativeTime(t.ms, now)})</span>
												{:else}
													<span class="val">{show(v)}</span>
												{/if}
												{#if CLAIMS[k]}<span class="what">{CLAIMS[k]}</span>{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						{/if}
					{/if}
				</section>

				{#if jwt.kind === 'jws'}
					<section class="part" aria-labelledby="jwt-s">
						<div class="part-head">
							<h2 id="jwt-s"><span class="dot p2"></span>Signature</h2>
							{#if jwt.signature}<CopyButton value={jwt.signature} label="Copy" compact />{/if}
						</div>
						<p class="sigtext">{jwt.signature || 'Empty'}</p>
					</section>
				{/if}
			{:else}
				<p class="idle">The header, claims and signature appear here when you paste a token.</p>
			{/if}
		</div>
	{/snippet}

	{#snippet notes()}
	<p>
		A JWT is three base64url pieces joined by dots: a header, a payload of claims, and a signature. The first two are only
		encoded, not encrypted, so anyone holding the token can read them, which is all this page does. Don’t put secrets in a
		payload.
	</p>
	<p>
		The signature is not checked here. A decoded token tells you what it claims, not whether those claims are true: only the
		server that holds the key can verify that. Times are read as seconds since 1970 and shown in your local time zone. The
		token stays in this tab.
	</p>
	{/snippet}
</Workspace>

<style>
	:global(.jwt-p0) {
		color: var(--syn-tag);
	}
	:global(.jwt-p1) {
		color: var(--syn-keyword);
	}
	:global(.jwt-p2) {
		color: var(--syn-key);
	}
	:global(.jwt-p3) {
		color: var(--syn-symbol);
	}
	:global(.jwt-dot) {
		color: var(--faint);
	}
	.push {
		margin-left: auto;
		font-size: 12.5px;
		color: var(--faint);
	}
	/* The decoded token, scrolling inside the output pane. */
	.decoded {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 16px 20px 24px;
		background: var(--well);
	}
	.idle {
		margin: 0;
		font-size: 13.5px;
		color: var(--faint);
	}
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
		padding: 12px 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
	}
	.status strong {
		font-size: 14.5px;
	}
	.status span {
		font-size: 13px;
		color: var(--muted);
	}
	.status.ok {
		border-color: color-mix(in srgb, var(--syn-string) 45%, var(--line));
	}
	.status.ok strong {
		color: var(--syn-string);
	}
	.status.bad {
		border-color: color-mix(in srgb, var(--danger) 45%, var(--line));
	}
	.status.bad strong {
		color: var(--danger);
	}
	.status.warn strong {
		color: var(--syn-number);
	}
	.warnings {
		margin: 12px 0 0;
		padding-left: 20px;
		font-size: 13.5px;
		color: var(--muted);
	}
	.warnings li + li {
		margin-top: 4px;
	}
	.part {
		margin-top: 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		overflow: hidden;
	}
	.part-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 8px 10px 8px 16px;
		border-bottom: 1px solid var(--line);
	}
	.part-head h2 {
		margin: 0;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.part :global(pre.code) {
		border: 0;
		border-radius: 0;
		resize: none;
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 8px;
		border-radius: 50%;
		vertical-align: 1px;
	}
	.dot.p0 {
		background: var(--syn-tag);
	}
	.dot.p1 {
		background: var(--syn-keyword);
	}
	.dot.p2 {
		background: var(--syn-key);
	}
	.claims {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}
	.claims th,
	.claims td {
		padding: 8px 12px;
		border-top: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	.claims th {
		width: 1%;
		padding-left: 16px;
		white-space: nowrap;
		font-weight: 500;
	}
	.claims td {
		padding-right: 16px;
		overflow-wrap: anywhere;
	}
	.what {
		display: block;
		margin-top: 2px;
		font-size: 12px;
		color: var(--faint);
	}
	.rel {
		color: var(--muted);
	}
	.val {
		font-family: var(--font-mono);
		font-size: 12.5px;
	}
	.empty {
		margin: 0;
		padding: 16px;
		color: var(--muted);
	}
	.sigtext {
		margin: 0;
		padding: 12px 16px 14px;
		font-family: var(--font-mono);
		font-size: 12.5px;
		word-break: break-all;
		color: var(--syn-key);
	}
</style>
