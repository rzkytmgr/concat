<script lang="ts">
	import { md5 } from '@concat/core';
	import DigestTool from '#lib/components/DigestTool.svelte';

	const algorithms = [{ name: 'MD5', note: '128-bit. Fine for spotting accidental corruption, nothing more.' }];
	const compute = (_alg: string, bytes: Uint8Array<ArrayBuffer>) => md5(bytes);
</script>

<DigestTool id="md5" name="MD5 hash" {algorithms} {compute}>
	{#snippet footer()}
		<p>
			MD5 collisions can be produced in seconds on a laptop, so two different files can share a digest on purpose. Use it
			to match a published checksum or a legacy system, and reach for SHA-256 for anything security-related.
		</p>
	{/snippet}
</DigestTool>
