<script lang="ts">
	import { atbash } from '@concat/core';
	import TextTransform from '#lib/components/TextTransform.svelte';
</script>

<TextTransform id="atb" name="Atbash cipher" transform={atbash} outputLabel="Atbash" placeholder="Type or paste text. The same step encrypts and decrypts" sample="Hello, World! Wizard of Oz" okLabel="Converted">
	{#snippet footer()}
		<p>
			Atbash swaps each letter with its mirror in the alphabet: A↔Z, B↔Y, C↔X and so on. There is no key, and applying it
			twice gives back the original, so one box does both directions. It comes from the Hebrew alphabet and shows up in
			the Bible and in puzzle hunts.
		</p>
	{/snippet}
</TextTransform>
