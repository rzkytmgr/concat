<script lang="ts">
	import { parseCidr, splitSubnet } from '@concat/core';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';

	let input = $state('192.168.1.0/24');
	let splitTo = $state('');

	const parsed = $derived.by(() => {
		if (!input.trim()) return null;
		try {
			return { ok: true as const, s: parseCidr(input) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	});
	const s = $derived(parsed?.ok ? parsed.s : null);
	const bits = $derived(s?.version === 6 ? 128 : 32);

	const big = (n: bigint) => (n < 10n ** 15n ? Number(n).toLocaleString() : `2^${n.toString(2).length - 1}${n & (n - 1n) ? '+' : ''} (${n.toLocaleString()})`);

	function setPrefix(p: number) {
		if (!s) return;
		input = `${s.address}/${p}`;
	}

	const splitOptions = $derived.by(() => {
		if (!s) return [];
		const out: { value: string; label: string; note?: string }[] = [];
		for (let p = s.prefix + 1; p <= Math.min(bits, s.prefix + 16); p++) {
			const n = 1n << BigInt(p - s.prefix);
			out.push({ value: String(p), label: `/${p}`, note: `${n.toLocaleString()} subnets` });
		}
		return out;
	});

	$effect(() => {
		const opts = splitOptions;
		if (!opts.some((o) => o.value === splitTo)) splitTo = opts[Math.min(1, opts.length - 1)]?.value ?? '';
	});

	const split = $derived(s && splitTo ? splitSubnet(s, Number(splitTo), 256) : null);

	const rows = $derived.by(() => {
		if (!s) return [];
		const r: { k: string; v: string; mono?: boolean; copy?: boolean }[] = [
			{ k: 'Address', v: s.address, copy: true },
			{ k: 'Network', v: `${s.network}/${s.prefix}`, copy: true },
			...(s.broadcast ? [{ k: 'Broadcast', v: s.broadcast, copy: true }] : []),
			{ k: s.version === 4 && s.prefix <= 30 ? 'Usable range' : 'Range', v: `${s.first} – ${s.last}`, copy: true },
			{ k: 'Usable hosts', v: big(s.usable) },
			{ k: 'Total addresses', v: big(s.total) },
			{ k: s.version === 4 ? 'Netmask' : 'Prefix mask', v: s.netmask, copy: true },
			...(s.version === 4 ? [{ k: 'Wildcard mask', v: s.wildcard, copy: true }] : []),
			{ k: 'Type', v: s.kind },
			...(s.version === 6 ? [{ k: 'Expanded', v: s.expanded, copy: true }] : []),
			{ k: 'Reverse DNS', v: s.reverse, copy: true },
			{ k: 'Address in binary', v: s.addressBits, mono: true },
			{ k: 'Mask in binary', v: s.maskBits, mono: true }
		];
		return r;
	});

	const EXAMPLES = ['192.168.1.0/24', '10.0.0.0/8', '172.16.5.4 255.255.240.0', '203.0.113.7/30', '2001:db8:abcd::/48', 'fe80::1/64'];
</script>

<section class="card">
	<div class="card-head">
		<label class="card-title" for="sn-in">Address and prefix</label>
	</div>
	<div class="body">
		<input
			id="sn-in"
			class="input is-data big"
			bind:value={input}
			placeholder="192.168.1.10/24, 10.0.0.5 255.255.0.0 or 2001:db8::/48"
			spellcheck="false"
			autocomplete="off"
			autocapitalize="off"
			aria-invalid={parsed ? !parsed.ok : false}
		/>
		{#if s}
			<div class="slider">
				<label class="field-label" for="sn-prefix">Prefix /{s.prefix}</label>
				<input id="sn-prefix" type="range" min="0" max={bits} value={s.prefix} oninput={(e) => setPrefix(Number(e.currentTarget.value))} />
			</div>
		{/if}
		<div class="examples">
			<span>Try</span>
			{#each EXAMPLES as ex (ex)}
				<button type="button" class="chip" onclick={() => (input = ex)}>{ex}</button>
			{/each}
		</div>
		{#if parsed && !parsed.ok}
			<p class="notice is-error" role="alert">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" /></svg>
				{parsed.error}
			</p>
		{/if}
	</div>
</section>

{#if s}
	<div class="grid">
		<section class="card" aria-labelledby="sn-res">
			<div class="card-head">
				<h2 class="card-title" id="sn-res">IPv{s.version} /{s.prefix}</h2>
				<span class="hint">{s.kind}</span>
			</div>
			<table class="facts">
				<tbody>
					{#each rows as r (r.k)}
						<tr>
							<th>{r.k}</th>
							<td class:mono={r.mono}><span class="v">{r.v}</span></td>
							<td class="c">{#if r.copy}<CopyButton value={r.v} label="Copy {r.k.toLowerCase()}" compact />{/if}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section class="card" aria-labelledby="sn-split">
			<div class="card-head">
				<h2 class="card-title" id="sn-split">Split into</h2>
				{#if splitOptions.length}
					<Dropdown label="Subnet size" bind:value={splitTo} options={splitOptions} />
				{/if}
				{#if split?.list.length}
					<div class="card-actions"><CopyButton value={split.list.join('\n')} label="Copy subnets" /></div>
				{/if}
			</div>
			{#if !splitOptions.length}
				<p class="empty">A single address can’t be split any further.</p>
			{:else if split}
				<ol class="subnets">
					{#each split.list as net, i (net)}<li><span class="i">{i + 1}</span>{net}</li>{/each}
				</ol>
				{#if split.count > BigInt(split.list.length)}
					<p class="more">First {split.list.length} of {split.count.toLocaleString()} subnets.</p>
				{/if}
			{/if}
		</section>
	</div>
{/if}

<div class="notes">
	<p>
		The network address is the first address of the block and, in IPv4, the broadcast address is the last; neither is
		normally given to a host, so a /24 has 254 usable addresses. /31 and /32 are exceptions: a /31 is a point-to-point link
		where both addresses are usable (RFC 3021), and a /32 is one host. IPv6 has no broadcast, so every address in the range
		counts.
	</p>
	<p>
		You can type a dotted netmask after a space instead of a prefix. IPv6 addresses are shown in the short form from RFC
		5952, and the “Type” row tells you whether a block is private, documentation, loopback and so on.
	</p>
</div>

<style>
	.body {
		padding: 18px 24px 20px;
	}
	.big {
		height: 46px;
		font-size: 16px;
	}
	.slider {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-top: 16px;
	}
	.slider .field-label {
		width: 92px;
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	.slider input {
		flex: 1;
		accent-color: var(--accent);
	}
	.examples {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-top: 14px;
		font-size: 13px;
		color: var(--faint);
	}
	.examples span {
		margin-right: 4px;
	}
	.chip {
		padding: 3px 10px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		font-family: var(--font-mono);
		font-size: 12.5px;
		color: var(--muted);
		cursor: pointer;
	}
	.chip:hover {
		color: var(--text);
		border-color: var(--faint);
	}
	.body .notice {
		margin: 14px 0 0;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: 20px;
		align-items: start;
		margin-top: 20px;
	}
	.facts {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	.facts th,
	.facts td {
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: middle;
	}
	.facts tr:last-child th,
	.facts tr:last-child td {
		border-bottom: 0;
	}
	.facts th {
		width: 1%;
		padding-left: 24px;
		white-space: nowrap;
		font-weight: 500;
		color: var(--muted);
	}
	.v {
		font-family: var(--font-mono);
		font-size: 13.5px;
		overflow-wrap: anywhere;
	}
	.mono .v {
		font-size: 12px;
		letter-spacing: 0.02em;
	}
	.c {
		width: 1%;
		padding-right: 16px;
	}
	.empty {
		margin: 0;
		padding: 20px 24px;
		color: var(--muted);
	}
	.subnets {
		margin: 0;
		padding: 8px 0;
		max-height: 520px;
		overflow: auto;
		list-style: none;
		font-family: var(--font-mono);
		font-size: 13.5px;
	}
	.subnets li {
		padding: 4px 24px;
	}
	.i {
		display: inline-block;
		width: 3.5em;
		color: var(--faint);
	}
	.more {
		margin: 0;
		padding: 12px 24px;
		font-size: 13px;
		color: var(--faint);
		border-top: 1px solid var(--line);
	}
	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
