<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { bytesToHex, bytesToNumber, hexToBytes, numberToBytes, numericTypes, typeSize, type NumericType } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import ValueList from '#lib/components/ValueList.svelte';

	let mode = $state<'encode' | 'decode'>('encode');
	let value = $state('');
	let type = $state<NumericType>('int32');
	let bytesIn = $state('');

	const spaced = (b: Uint8Array) => bytesToHex(b, { separator: ' ', uppercase: true });
	const bits = (b: Uint8Array) => [...b].map((x) => x.toString(2).padStart(8, '0')).join(' ');

	let endian = $state<'big' | 'little'>('little');
	const endianNote = $derived(endian === 'big' ? 'Network order, most significant byte first' : 'x86 and ARM in memory, least significant byte first');

	const encoded = $derived.by(() => {
		if (!value.trim()) return { rows: [], error: '' };
		try {
			const b = numberToBytes(value, type, endian);
			return {
				error: '',
				rows: [
					{ name: 'Bytes', note: endian === 'big' ? 'Big-endian' : 'Little-endian', value: spaced(b) },
					{ name: 'Bits', value: bits(b) },
					{ name: 'C bytes', note: 'Ready for an array literal', value: [...b].map((x) => '0x' + x.toString(16).padStart(2, '0')).join(', ') },
					{ name: 'Byte-swapped', note: endian === 'big' ? 'Little-endian' : 'Big-endian', value: spaced(b.slice().reverse()) }
				]
			};
		} catch (e) {
			return { rows: [], error: (e as Error).message };
		}
	});

	const decoded = $derived.by(() => {
		if (!bytesIn.trim()) return { rows: [], error: '', size: 0 };
		let bytes: Uint8Array;
		try {
			bytes = hexToBytes(bytesIn);
		} catch (e) {
			return { rows: [], error: (e as Error).message, size: 0 };
		}
		const fitting = numericTypes.filter((t) => typeSize(t) === bytes.length);
		const rows: { name: string; note?: string; value: string }[] = fitting.map((t) => ({ name: t, value: bytesToNumber(bytes, t, endian) }));
		rows.push({ name: 'Byte-swapped', note: 'Same bytes, reversed', value: spaced(bytes.slice().reverse()) });
		const error = fitting.length ? '' : `Numbers are read from 1, 2, 4 or 8 bytes. This is ${bytes.length}.`;
		return { rows, error, size: bytes.length };
	});
</script>

<div class="toolbar">
	<Segmented
		label="Direction"
		bind:value={mode}
		options={[
			{ value: 'encode', label: 'Number to bytes' },
			{ value: 'decode', label: 'Bytes to number' }
		]}
	/>
	<Segmented
		label="Byte order"
		bind:value={endian}
		options={[
			{ value: 'big', label: 'Big-endian' },
			{ value: 'little', label: 'Little-endian' }
		]}
	/>
	<span class="hint">{endianNote}</span>
</div>

<div class="layout">
	{#if mode === 'encode'}
		<div class="card">
			<div class="card-head"><span class="card-title">Number</span></div>
			<div class="card-body">
				<div class="field">
					<label class="field-label" for="end-val">Value</label>
					<input id="end-val" class="input is-data" bind:value={value} spellcheck="false" autocomplete="off" placeholder="e.g. 305419896, 0x12345678, -2 or 3.14" />
				</div>
				<div class="field type-field">
					<label class="field-label" for="end-type">Type</label>
					<Dropdown
						id="end-type"
						variant="field"
						label="Type"
						bind:value={type}
						options={numericTypes.map((t) => ({ value: t, label: t, note: `${typeSize(t)} ${typeSize(t) === 1 ? 'byte' : 'bytes'}` }))}
					/>
				</div>
			</div>
			{#if encoded.error}<p class="notice is-error" role="alert">{encoded.error}</p>{/if}
		</div>
		<section class="card" aria-label="Bytes">
			<ValueList stacked rows={encoded.rows.length ? encoded.rows : [{ name: 'Bytes', value: '' }, { name: 'Bits', value: '' }]} empty="Enter a value" />
		</section>
	{:else}
		<div class="card">
			<div class="card-head"><span class="card-title">Bytes</span></div>
			<div class="card-body">
				<div class="field">
					<label class="field-label" for="end-bytes">Bytes in hex</label>
					<input id="end-bytes" class="input is-data" bind:value={bytesIn} spellcheck="false" autocomplete="off" placeholder="e.g. 78 56 34 12" />
				</div>
				{#if decoded.size}<p class="field-help count">{decoded.size} {decoded.size === 1 ? 'byte' : 'bytes'}</p>{/if}
			</div>
			{#if decoded.error}<p class="notice is-error" role="alert">{decoded.error}</p>{/if}
		</div>
		<section class="card" aria-label="Interpretations">
			<ValueList stacked rows={decoded.rows.length ? decoded.rows : [{ name: 'Number', value: '' }]} empty="Enter some bytes" />
		</section>
	{/if}
</div>

<div class="notes">
	<p>
		Endianness is the order a multi-byte number is stored in. <code>0x12345678</code> is <code>12 34 56 78</code> in
		big-endian, the order used by network protocols and most file headers, and <code>78 56 34 12</code> in
		little-endian, which is how x86 and nearly all ARM systems keep it in memory. Negative integers use two's
		complement; floats use IEEE 754.
	</p>
</div>

<style>
	.hint {
		font-size: 13.5px;
		color: var(--faint);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: stretch;
	}
	.type-field {
		margin-top: 16px;
	}
	.count {
		margin: 10px 0 0;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
