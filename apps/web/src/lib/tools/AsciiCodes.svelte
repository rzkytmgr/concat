<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { codesToText, textToCodes, type CodeFormat, type CodeUnit } from '@concat/core';
	import Segmented from '#lib/components/Segmented.svelte';
	import TextConverter, { type Direction } from '#lib/components/TextConverter.svelte';

	let mode = $state<Direction>('encode');
	let format = $state<CodeFormat>('dec');
	let unit = $state<CodeUnit>('codepoint');

	const convert = (m: Direction, input: string) => (m === 'encode' ? textToCodes(input, format, unit) : codesToText(input, format, unit));

	const controls = 'NUL SOH STX ETX EOT ENQ ACK BEL BS HT LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US'.split(' ');
	const table = Array.from({ length: 128 }, (_, i) => ({
		dec: i,
		hex: i.toString(16).toUpperCase().padStart(2, '0'),
		char: i < 32 ? controls[i] : i === 32 ? 'Space' : i === 127 ? 'DEL' : String.fromCharCode(i),
		control: i < 33 || i === 127
	}));
	const columns = [0, 1, 2, 3].map((c) => table.slice(c * 32, c * 32 + 32));
</script>

<TextConverter
	id="ascii"
	bind:mode
	directions={{ encode: 'Text to codes', decode: 'Codes to text' }}
	labels={{ encode: ['Text', 'Codes'], decode: ['Codes', 'Text'] }}
	placeholders={{ encode: 'Type text to see its character codes', decode: 'Paste codes separated by spaces or commas, e.g. 72 105' }}
	{convert}
>
	{#snippet options()}
		<Dropdown
			label="Number format"
			align="start"
			bind:value={format}
			options={[
				{ value: 'dec', label: 'Decimal' },
				{ value: 'hex', label: 'Hexadecimal' },
				{ value: 'oct', label: 'Octal' },
				{ value: 'bin', label: 'Binary' }
			]}
		/>
		<Segmented
			label="Unit"
			size="sm"
			bind:value={unit}
			options={[
				{ value: 'codepoint', label: 'Per character' },
				{ value: 'utf8', label: 'Per UTF-8 byte' }
			]}
		/>
	{/snippet}
	{#snippet footer()}
		<p>
			“Per character” gives the Unicode code point, which is the ASCII code for anything below 128. “Per UTF-8 byte” shows
			how the text is actually stored: <code>é</code> is code point 233 but the two bytes <code>195 169</code>. When
			decoding, prefixes like <code>0x</code>, <code>U+</code>, <code>\u</code> and <code>&amp;#</code> are understood.
		</p>
	{/snippet}
</TextConverter>

<div class="ws-notes">
	<details class="card ascii">
		<summary>ASCII table, 0–127</summary>
		<div class="cols">
			{#each columns as col, ci (ci)}
				<table>
					<thead><tr><th scope="col">Dec</th><th scope="col">Hex</th><th scope="col">Char</th></tr></thead>
					<tbody>
						{#each col as row (row.dec)}
							<tr>
								<td>{row.dec}</td>
								<td>{row.hex}</td>
								<td class:ctl={row.control}>{row.char}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/each}
		</div>
	</details>
</div>

<style>
	.ascii {
		margin-top: 20px;
		padding: 0;
	}
	summary {
		padding: 16px 24px;
		font-weight: 600;
		font-size: 14.5px;
		cursor: pointer;
	}
	.ascii[open] summary {
		border-bottom: 1px solid var(--line);
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
		font-variant-numeric: tabular-nums;
	}
	table + table {
		border-left: 1px solid var(--line);
	}
	th {
		padding: 10px 14px;
		border-bottom: 1px solid var(--line);
		font-size: 12.5px;
		font-weight: 500;
		color: var(--faint);
		text-align: left;
	}
	td {
		padding: 4px 14px;
		color: var(--muted);
	}
	td:last-child {
		font-family: var(--font-mono);
		color: var(--text);
	}
	td.ctl {
		font-family: var(--font-sans);
		font-size: 12.5px;
		color: var(--faint);
	}
	tbody tr:nth-child(even) {
		background: var(--well);
	}
	@media (max-width: 900px) {
		.cols {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		table:nth-child(3) {
			border-left: 0;
		}
		table:nth-child(n + 3) {
			border-top: 1px solid var(--line);
		}
	}
</style>
