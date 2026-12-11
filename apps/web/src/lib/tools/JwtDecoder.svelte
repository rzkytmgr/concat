<script lang="ts">
	import { decodeJwt, relativeTime } from '@concat/core';
	import CodeEditor from '#lib/components/CodeEditor.svelte';
	import CodeView from '#lib/components/CodeView.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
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
</script>

<div class="card">
	<div class="card-head">
		<label class="card-title" for="jwt-in">Token</label>
		{#if jwt}<span class="hint">{jwt.header.alg ? `Signed with ${String(jwt.header.alg)}` : ''}</span>{/if}
		<div class="card-actions">
			<button type="button" class="btn quiet" onclick={() => (token = '')} disabled={!token}>Clear</button>
		</div>
	</div>
	<CodeEditor
		id="jwt-in"
		bind:value={token}
		{render}
		minHeight="150px"
		placeholder="Paste a token, with or without “Bearer”: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.signature"
	/>
</div>

{#if decoded && !decoded.ok}
	<p class="notice is-error top" role="alert">
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
		{decoded.error}
	</p>
{/if}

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

	<div class="io">
		<section class="card">
			<div class="card-head">
				<h2 class="card-title"><span class="dot p0"></span>Header</h2>
				<div class="card-actions"><CopyButton value={headerJson} label="Copy header" /></div>
			</div>
			<CodeView value={headerJson} lang="json" label="Header" />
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

		<section class="card">
			<div class="card-head">
				<h2 class="card-title"><span class="dot p1"></span>Payload</h2>
				{#if jwt.kind === 'jws'}<div class="card-actions"><CopyButton value={payloadText} label="Copy payload" /></div>{/if}
			</div>
			{#if jwt.kind === 'jwe'}
				<p class="empty">Encrypted. Only the holder of the key can read it.</p>
			{:else}
				<CodeView value={payloadText} lang={jwt.payloadIsJson ? 'json' : 'plain'} label="Payload" />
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
	</div>

	{#if jwt.kind === 'jws'}
		<section class="card sig">
			<div class="card-head">
				<h2 class="card-title"><span class="dot p2"></span>Signature</h2>
				{#if jwt.signature}<div class="card-actions"><CopyButton value={jwt.signature} label="Copy signature" /></div>{/if}
			</div>
			<p class="sigtext">{jwt.signature || 'Empty'}</p>
		</section>
	{/if}
{/if}

<div class="notes">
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
</div>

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
	.card :global(.code-edit textarea) {
		word-break: break-all;
	}
	.top {
		margin-top: 16px;
	}
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
		margin-top: 20px;
		padding: 14px 20px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
	}
	.status strong {
		font-size: 15px;
	}
	.status span {
		font-size: 13.5px;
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
		font-size: 14px;
		color: var(--muted);
	}
	.warnings li + li {
		margin-top: 4px;
	}
	.io {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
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
		font-size: 13.5px;
	}
	.claims th,
	.claims td {
		padding: 9px 12px;
		border-top: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	.claims th {
		width: 1%;
		padding-left: 24px;
		white-space: nowrap;
		font-weight: 500;
	}
	.claims td {
		padding-right: 24px;
		overflow-wrap: anywhere;
	}
	.what {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		color: var(--faint);
	}
	.rel {
		color: var(--muted);
	}
	.val {
		font-family: var(--font-mono);
		font-size: 13px;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.sig {
		margin-top: 20px;
	}
	.sigtext {
		margin: 0;
		padding: 16px 24px 20px;
		font-family: var(--font-mono);
		font-size: 13px;
		word-break: break-all;
		color: var(--syn-key);
	}
	@media (max-width: 1100px) {
		.io {
			grid-template-columns: 1fr;
		}
	}
</style>
