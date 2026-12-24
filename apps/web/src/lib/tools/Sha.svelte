<script lang="ts">
	import { sha, sha3, sha3Algorithms, shaAlgorithms, type Sha3Algorithm, type ShaAlgorithm } from '@concat/core';
	import DigestTool from '#lib/components/DigestTool.svelte';

	const notes: Record<string, string> = {
		'SHA-1': '160-bit. Broken for collisions, still common in Git and old checksums.',
		'SHA-256': '256-bit. The usual default.',
		'SHA-384': '384-bit. SHA-512 with its own starting values, cut short.',
		'SHA-512': '512-bit. The longest output in the SHA-2 family.',
		'SHA3-224': '224-bit SHA-3.',
		'SHA3-256': '256-bit. Same output size as SHA-256, different construction.',
		'SHA3-384': '384-bit SHA-3.',
		'SHA3-512': '512-bit SHA-3.',
		'Keccak-256': 'Original Keccak padding. What Ethereum calls keccak256.'
	};

	const algorithms = [...shaAlgorithms, ...sha3Algorithms].map((name) => ({ name, note: notes[name] ?? '' }));

	const compute = (alg: string, bytes: Uint8Array<ArrayBuffer>) =>
		(shaAlgorithms as readonly string[]).includes(alg) ? sha(alg as ShaAlgorithm, bytes) : sha3(alg as Sha3Algorithm, bytes);
</script>

<DigestTool id="sha" name="SHA hash" {algorithms} initial="SHA-256" {compute}>
	{#snippet footer()}
		<p>
			SHA-1 and SHA-2 are computed with the browser's Web Crypto; SHA-3 and Keccak run in JavaScript in this tab.
		</p>
		<p>
			Keccak-256 and SHA3-256 are not interchangeable. NIST changed the padding byte when it standardised SHA-3, so the
			same input gives different digests. If a value has to match Solidity or web3 libraries, pick Keccak-256.
		</p>
	{/snippet}
</DigestTool>
