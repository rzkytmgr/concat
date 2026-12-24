<script lang="ts" module>
	const glyphs: Record<string, string> = {
		overview: 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z',
		base64: 'M7 4H5v12h2M13 4h2v12h-2M8.5 8h3M8.5 12h3',
		hex: 'M10 2.8l6.2 3.6v7.2L10 17.2l-6.2-3.6V6.4z',
		'url-encode':
			'M8.6 11.4l2.8-2.8M7.2 9.4l-1.7 1.7a2.6 2.6 0 0 0 3.7 3.7l1.7-1.7M12.8 10.6l1.7-1.7a2.6 2.6 0 0 0-3.7-3.7L9.1 6.9',
		'html-entities': 'M7 6l-4 4 4 4M13 6l4 4-4 4M11.2 5l-2.4 10',
		sha: 'M8.2 3.5L6.8 16.5M13.2 3.5l-1.4 13M4.5 7.5h12M3.5 12.5h12',
		md5: 'M4 4h12v12H4zM9 7l-.8 6M12.4 7l-.8 6M6.8 8.8h6.6M6.4 11.2h6.6',
		hmac: 'M10 10a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0zM10 10h7M14.6 10v2.8M17 10v2',
		'aes-gcm': 'M5 9h10v8H5zM7 9V6.6a3 3 0 0 1 6 0V9M10 12.2v1.8',
		uuid: 'M3 5h14v10H3zM6 8.6h5M6 11.6h8',
		'case-converter': 'M2.8 15.5l3.8-11 3.8 11M4.1 11.8h5M16.8 9.6v5.9M16.8 12.6a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z',
		slugify: 'M3 7h4M3 13h4M8.5 10h3M13 7h4M13 13h4',
		'word-counter': 'M9 16V4M13 16V4M8 4h8M9 4a3 3 0 0 0 0 6',
		'sort-lines': 'M3.5 5h7M3.5 10h5M3.5 15h3M14.5 4v12M12 13.5l2.5 2.5 2.5-2.5',
		whitespace: 'M3 12v3.5h14V12M6 6.5h8',
		reverse: 'M4 7h12M13 4l3 3-3 3M16 13H4M7 10l-3 3 3 3',
		repeat: 'M4 9.5V8a3 3 0 0 1 3-3h9M13.5 2.5 16 5l-2.5 2.5M16 10.5V12a3 3 0 0 1-3 3H4M6.5 17.5 4 15l2.5-2.5',
		'base-converter': 'M5 5v10M3.4 6.6 5 5M13 5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 13 5z',
		'binary-text': 'M4.5 4v5.5M15.5 4v5.5M9 4h2a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3.5 13h13M3.5 16.5h8',
		ascii: 'M2.8 16l3.8-11 3.8 11M4.1 12.3h5M13.5 6.5h3.5M13.5 10.5h3.5M13.5 14.5h3.5',
		endianness: 'M2.5 5.5h4v4h-4zM8 5.5h4v4H8zM13.5 5.5h4v4h-4zM4.5 14.5h11M13 12l2.5 2.5L13 17',
		caesar: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM13.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM10 3v3.5M10 13.5V17M3 10h3.5M13.5 10H17',
		vigenere: 'M3.5 3.5h13v13h-13zM3.5 8h13M3.5 12.5h13M8 3.5v13M12.5 3.5v13',
		atbash: 'M10 3v14M7.5 6 4 10l3.5 4M12.5 6l3.5 4-3.5 4',
		'rail-fence': 'M2.5 5l3.75 10L10 5l3.75 10L17.5 5',
		xor: 'M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM10 3.5v13M3.5 10h13',
		morse: 'M3 7h1M7 7h6M16 7h1M3 13h6M12 13h1M16 13h1',
		'markdown-table': 'M3 4.5h14v11H3zM3 8.5h14M8 4.5v11M12.5 4.5v11',
		'text-diff': 'M3 3.5h6v13H3zM11 3.5h6v13h-6zM4.6 8h2.8M12.6 8h2.8M14 6.6v2.8M4.6 12.5h2.8M12.6 12.5h2.8',
		regex: 'M13.5 3.5v7M10.5 5.2l6 3.6M16.5 5.2l-6 3.6M4 13h3.5v3.5H4z',
		jwt: 'M2.5 6.5h15v7h-15zM7.5 6.5v7M12.5 6.5v7',
		'data-convert': 'M3 3.5h5.5v5.5H3zM11.5 11h5.5v5.5h-5.5zM10.5 6.2H14v2.6M9.5 13.8H6v-2.6',
		subnet: 'M8 3h4v4H8zM3 13h4v4H3zM13 13h4v4h-4zM10 7v3M5 13v-3h10v3',
		'sql-format': 'M4 5c0-1.1 2.7-2 6-2s6 .9 6 2-2.7 2-6 2-6-.9-6-2zM4 5v10c0 1.1 2.7 2 6 2s6-.9 6-2V5M4 10c0 1.1 2.7 2 6 2s6-.9 6-2',
		'code-format': 'M3 4.5h8M5.5 8h9.5M5.5 11.5h7M3 15h10',
		'json-diff': 'M6 3.5H5a1.5 1.5 0 0 0-1.5 1.5v3l-1 2 1 2v3A1.5 1.5 0 0 0 5 16.5h1M14 3.5h1A1.5 1.5 0 0 1 16.5 5v3l1 2-1 2v3a1.5 1.5 0 0 1-1.5 1.5h-1M8 7.5h4M10 5.5v4M8 13h4',
		markdown: 'M2.5 5h15v10h-15zM5 12.5v-5l2 2.5 2-2.5v5M13.5 7.5v5M11.5 10.5l2 2 2-2',
		cron: 'M17 10a7 7 0 1 1-2-4.9M17 3.5V6h-2.5M10 6v4l2.5 2',
		'date-calc': 'M3.5 5h13v11.5h-13zM3.5 8.5h13M7 3v4M13 3v4M6.5 12h2M11.5 12h2M6.5 14.5h2',
		'unit-converter': 'M2.5 12.5l10-10 5 5-10 10zM6 9l1.5 1.5M8.5 6.5 10 8M11 4l1.5 1.5',
		base32: 'M3.5 4.5h13v11h-13zM6.5 8h2.5l-1.5 2a1.6 1.6 0 1 1-1.2 2.4M11.5 8.6a1.5 1.5 0 0 1 3 .2c0 1.4-3 2.5-3 3.7h3',
		unicode: 'M5 3.5v6.5a5 5 0 0 0 10 0V3.5M8 17h4',
		checksum: 'M5 2.5h7l3 3v12H5zM12 2.5v3h3M7.5 12l2 2 3.5-4',
		'url-parser': 'M3 6h4M9 6h8M3 10h7M12 10h5M3 14h2M7 14h10',
		'image-crop': 'M5.5 2.5v12h12M2.5 5.5h12v12',
		gradient: 'M3.5 3.5h13v13h-13zM3.5 16.5l13-13M3.5 10.5l7-7M9.5 16.5l7-7',
		'image-colors': 'M13 3.5l3.5 3.5-2 2-3.5-3.5zM11.5 7 5 13.5V15h1.5L13 8.5M3.5 16.5l1.5-1.5',
		'image-base64': 'M6 4H4v12h2M14 4h2v12h-2M7 13.5l2.2-3 1.6 2 1.2-1.5 1 2.5M12 7.5a1 1 0 1 0 0 .01',
		'svg-optimize': 'M3 15c3-8 11-8 14 0M2 15h2.5M15.5 15H18M10 7.5a1.5 1.5 0 1 0 0-.01',
		'json-format': 'M7 3.5H6a1.5 1.5 0 0 0-1.5 1.5v3L3 10l1.5 2v3A1.5 1.5 0 0 0 6 16.5h1M13 3.5h1A1.5 1.5 0 0 1 15.5 5v3l1.5 2-1.5 2v3a1.5 1.5 0 0 1-1.5 1.5h-1',
		'json-schema': 'M4 3.5h5v5H4zM11 11.5h5v5h-5zM6.5 8.5V14h4.5M13.5 11.5V6H9',
		'api-key': 'M8.5 11.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM8.5 11.5h8M14 11.5v2.5M16.5 11.5v2',
		lorem: 'M3.5 5h13M3.5 8.5h13M3.5 12h13M3.5 15.5h8',
		'fake-data': 'M13 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM4 17c.6-3.2 3-5 6-5s5.4 1.8 6 5',
		'test-cards': 'M2.5 5h15v10h-15zM2.5 8.5h15M5 12.5h4',
		'meta-tags': 'M3.5 4.5h7l6 6-6 6-7-7zM7 8h.01',
		robots: 'M5 7h10v8H5zM10 7V4M8 10.5h.01M12 10.5h.01M3 10v3M17 10v3M8 13h4',
		htaccess: 'M4 3.5h8l4 4v9H4zM12 3.5v4h4M7 11h6M7 14h4',
		gitignore: 'M6 4v8M8 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM16 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM14 8c0 3-4 2.5-7.2 4.6',
		'color-palette': 'M10 3a7 7 0 0 0 0 14c1.2 0 1.6-.8 1.3-1.6-.4-1 .2-2 1.3-2h1.6A2.8 2.8 0 0 0 17 10.6 7.2 7.2 0 0 0 10 3zM6.5 9.5h.01M9 6.5h.01M13 7.5h.01',
		'color-converter': 'M12 10a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM17 10a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z',
		contrast: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM10 3v14',
		'qr-code': 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h2v2h-2zM14.5 14.5h2v2h-2zM14.5 11.5h2M11.5 16.5h1',
		barcode: 'M3.5 4.5v11M6 4.5v11M8 4.5v11M11 4.5v11M13 4.5v11M16.5 4.5v11',
		calculator: 'M5 2.5h10v15H5zM7.5 5h5v2.5h-5zM7.5 10.5h.01M10 10.5h.01M12.5 10.5h.01M7.5 13h.01M10 13h.01M12.5 13h.01M7.5 15.5h.01M10 15.5h.01M12.5 15.5h.01',
		timestamp: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM10 6v4l2.5 2.5',
		'time-zones': 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM3 10h14M10 3c2 2 2.8 4.5 2.8 7s-.8 5-2.8 7c-2-2-2.8-4.5-2.8-7s.8-5 2.8-7z',
		'text-editor': 'M3.5 3.5h13v13h-13zM3.5 7h13M6 10h8M6 13h5',
		todo: 'M3.5 5.5l1.5 1.5 2.5-2.5M10 6h6.5M3.5 11.5l1.5 1.5 2.5-2.5M10 12h6.5M10 16h6.5',
		'image-converter': 'M3 4.5h9v7H3zM3 9.5l2.5-2.5 2.5 2.5 1.5-1.5 2.5 2.5M8 15.5h9v-7M15 13.5l2 2 -2 2',
		'image-resize': 'M5.5 2.5v12h12M2.5 5.5h12v12',
		'image-watermark': 'M3 3h14v14H3zM6 13l2-6 2 4 2-4 2 6',
		'image-sign': 'M2.5 14c2-1 3-5 4.5-5s.5 4 2 4 2-3 3-3 1 2 2 2 1.5-.5 2.5-1M2.5 17h15',
		'favicon': 'M4 4h12v12H4zM7 7h6v6H7z',
		'exif': 'M3 4.5h14v11H3zM10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 4.5l1-2h5l1 2',
		archive: 'M5 2.5h10v15H5zM10 2.5v2M10 5.5v1.5M10 8v1.5M8.5 10.5h3v3h-3z',
		'pdf-merge': 'M3 3h6v8H3zM11 9h6v8h-6zM6 13v2.5h3M14 7V4.5h-3',
		'pdf-split': 'M4 2.5h12v6H4zM4 11.5h12v6H4zM2 10h2M7 10h2M11 10h2M16 10h2',
		'pdf-pages': 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM12.5 13a2 2 0 1 0 3 1.8M15.5 11.5v1.6h-1.6',
		'images-to-pdf': 'M5 2.5h7l3 3v12H5zM12 2.5v3h3M7.5 14l2-2.5 1.5 1.5 1-1 1 2zM8.5 9a1 1 0 1 0 0-.01',
		'qr-reader': 'M3 6.5V3h3.5M13.5 3H17v3.5M17 13.5V17h-3.5M6.5 17H3v-3.5M6.5 6.5h3v3h-3zM10.5 10.5h3v3h-3zM3 10h14',
		password:
			'M2.8 6.5h14.4v7H2.8zM7.2 10a.9.9 0 1 1-1.8 0 .9.9 0 0 1 1.8 0zM10.9 10a.9.9 0 1 1-1.8 0 .9.9 0 0 1 1.8 0zM14.6 10a.9.9 0 1 1-1.8 0 .9.9 0 0 1 1.8 0z'
	};
</script>

<script lang="ts">
	// `category` used to pick a tint per category. Icons are monochrome now; the prop stays
	// so call sites keep passing it and a per-category style can come back without churn.
	let {
		slug,
		category = 'neutral',
		size = 'md',
		dim = false
	}: { slug: string; category?: string; size?: 'sm' | 'md' | 'lg'; dim?: boolean } = $props();
</script>

<span class="tile {size}" class:dim data-category={category} aria-hidden="true">
	<svg viewBox="0 0 20 20"><path d={glyphs[slug] ?? glyphs.overview} /></svg>
</span>

<style>
	.tile {
		display: inline-grid;
		place-items: center;
		flex: none;
		border-radius: 8px;
		/* Monochrome: an unfilled square with a hairline edge, the glyph in the text colour. */
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--text);
	}
	.sm {
		width: 26px;
		height: 26px;
		border-radius: 7px;
	}
	.sm svg {
		width: 15px;
		height: 15px;
	}
	.md {
		width: 38px;
		height: 38px;
		border-radius: 10px;
	}
	.md svg {
		width: 19px;
		height: 19px;
	}
	.lg {
		width: 56px;
		height: 56px;
		border-radius: 14px;
	}
	.lg svg {
		width: 26px;
		height: 26px;
	}
	svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.dim {
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--faint);
	}
</style>
