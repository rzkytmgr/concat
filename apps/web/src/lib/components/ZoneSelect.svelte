<script lang="ts">
	import { timeZones } from '@concat/core';
	import Dropdown from './Dropdown.svelte';

	let {
		value = $bindable(),
		id,
		label,
		placeholder = 'Search a city or zone'
	}: { value: string; id: string; label: string; placeholder?: string } = $props();

	const zones = timeZones().map((z) => ({ value: z, label: z.replaceAll('_', ' '), note: offset(z) }));

	function offset(zone: string) {
		try {
			const part = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' })
				.formatToParts(new Date())
				.find((p) => p.type === 'timeZoneName');
			return part?.value.replace('GMT', 'UTC') ?? '';
		} catch {
			return '';
		}
	}
</script>

<div class="field">
	<label class="field-label" for={id}>{label}</label>
	<Dropdown {id} variant="field" {label} {placeholder} searchable bind:value options={zones} />
</div>
