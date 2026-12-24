import type { ToolMeta as Tool } from '@concat/core';

export const SITE_URL = __SITE_URL__;
export const GOOGLE_VERIFICATION = __GOOGLE_VERIFICATION__;
export const REPO_URL = __REPO_URL__;
export const APP_VERSION = __APP_VERSION__;
export const SITE_NAME = 'concat';
export const SITE_TAGLINE = 'Developer and everyday tools that run in your browser';

export const absolute = (path: string) => SITE_URL + (path.startsWith('/') ? path : `/${path}`);
export const toolPath = (slug: string) => `/tools/${slug}/`;
export const categoryPath = (id: string) => `/category/${id}/`;

// Tools laid out like an editor: a one-line page intro, and the input and output panels
// stretched to the bottom of the first screen. The tool page reads this list and passes it
// down by context, so the tool components themselves need no change.
export const workspaceTools = new Set<string>(['json-format', 'sql-format', 'code-format', 'data-convert', 'json-schema', 'markdown', 'svg-optimize', 'json-diff', 'text-diff', 'text-editor', 'regex', 'markdown-table', 'word-counter', 'sort-lines', 'whitespace', 'unicode', 'fake-data', 'image-crop', 'image-resize', 'image-sign', 'image-watermark', 'gitignore', 'htaccess', 'robots', 'meta-tags', 'test-cards', 'image-colors', 'image-converter', 'exif', 'favicon', 'gradient',
	'base64', 'hex', 'binary-text', 'html-entities', 'url-encode', 'morse', 'ascii', 'rail-fence', 'vigenere', 'atbash', 'base32', 'repeat', 'reverse', 'slugify', 'xor', 'md5', 'sha', 'hmac', 'lorem', 'uuid', 'qr-code', 'barcode', 'qr-reader',
	'caesar', 'case-converter', 'jwt', 'aes-gcm', 'url-parser', 'image-base64']);

const LOCAL = 'Free, and it runs in your browser, so nothing is uploaded.';
const LOCAL_SHORT = 'Runs in your browser; nothing is uploaded.';

export function toolTitle(tool: Tool): string {
	const head = tool.headline ?? tool.name;
	const long = `${head} – free online tool | ${SITE_NAME}`;
	return long.length <= 60 ? long : `${head} | ${SITE_NAME}`;
}

export function toolDescription(tool: Tool): string {
	const d = tool.description;
	for (const extra of [LOCAL, LOCAL_SHORT]) if (d.length + extra.length + 1 <= 160) return `${d} ${extra}`;
	return d;
}

/** A representative tool icon for each category, used wherever a category needs a glyph. */
export const categoryGlyph: Record<Tool['category'], string> = {
	text: 'case-converter',
	encoding: 'base64',
	number: 'base-converter',
	hash: 'sha',
	cipher: 'caesar',
	generator: 'fake-data',
	web: 'meta-tags',
	image: 'exif',
	files: 'archive',
	code: 'qr-code'
};

export const categoryBlurb: Record<Tool['category'], string> = {
	text: 'Cleanup and reshaping for plain text, plus notes and to-dos that stay in this browser.',
	encoding: 'Turn text into another representation and back again.',
	number: 'Number bases, byte order, a calculator, timestamps and time zones.',
	hash: 'Digests, keyed MACs, password encryption, and secrets you can hand out.',
	cipher: 'Puzzle and CTF ciphers. Fun to use, useless for real secrets.',
	generator: 'Placeholder text, fixtures and identifiers for development.',
	web: 'JSON, tables, and the small files and tags every site needs.',
	image: 'Convert, crop, watermark and sign images, clean their metadata, and work with color.',
	files: 'Pack and unpack archives, and merge, split or rearrange PDFs.',
	code: 'Make QR codes and barcodes, or read a QR code.'
};

export const categoryIntro: Record<Tool['category'], { title: string; intro: string }> = {
	text: {
		title: 'Text tools',
		intro: 'Change case, make slugs, count words, sort and clean up lines, compare two versions of a text, or preview Markdown.'
	},
	encoding: {
		title: 'Encoding and decoding tools',
		intro: 'Encode and decode Base64, Base32, Base58, hex, binary, URL escapes, HTML entities and Morse, and look inside Unicode text.'
	},
	number: {
		title: 'Number, date and time tools',
		intro: 'Convert number bases, units, Unix timestamps and time zones, work out subnets, read cron expressions and count days between dates.'
	},
	hash: {
		title: 'Hash, encryption and secret tools',
		intro: 'Hash text and files with SHA, MD5, BLAKE3 or CRC32, compute HMACs, encrypt with AES-GCM, and generate passwords and API keys.'
	},
	cipher: {
		title: 'Classical cipher tools',
		intro: 'Caesar, ROT13, Vigenère, Atbash, rail fence and XOR. Good for puzzles, CTFs and teaching, not for protecting real secrets.'
	},
	generator: {
		title: 'Test data generators',
		intro: 'Placeholder text, fake people and addresses, test card numbers and UUIDs for filling forms, fixtures and databases.'
	},
	web: {
		title: 'Web and data tools',
		intro: 'Format and compare JSON, convert between JSON, YAML, CSV and XML, test regexes, decode JWTs, format SQL and code, and write robots.txt and meta tags.'
	},
	image: {
		title: 'Image and color tools',
		intro: 'Convert, compress, crop and resize images, strip EXIF data, add watermarks and signatures, optimize SVGs, and work with colors, gradients and contrast.'
	},
	files: {
		title: 'File and PDF tools',
		intro: 'Merge, split and reorder PDF pages, turn images into a PDF, and create or open zip and tar archives.'
	},
	code: {
		title: 'QR code and barcode tools',
		intro: 'Make QR codes and barcodes as SVG or PNG, and read QR codes from your camera or an image.'
	}
};

const appCategory: Partial<Record<Tool['category'], string>> = {
	text: 'UtilitiesApplication',
	number: 'UtilitiesApplication',
	files: 'UtilitiesApplication',
	image: 'MultimediaApplication',
	hash: 'SecurityApplication'
};

export function toolJsonLd(tool: Tool, categoryName: string) {
	const url = absolute(toolPath(tool.slug));
	return [
		{
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: tool.headline ?? tool.name,
			alternateName: tool.headline ? tool.name : undefined,
			description: toolDescription(tool),
			url,
			applicationCategory: appCategory[tool.category] ?? 'DeveloperApplication',
			applicationSubCategory: categoryName,
			operatingSystem: 'Any',
			browserRequirements: 'Requires JavaScript and a modern browser',
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
			keywords: tool.keywords.join(', '),
			image: absolute('/og.png'),
			inLanguage: 'en',
			isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absolute('/') }
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'All tools', item: absolute('/') },
				{ '@type': 'ListItem', position: 2, name: categoryName, item: absolute(categoryPath(tool.category)) },
				{ '@type': 'ListItem', position: 3, name: tool.name, item: url }
			]
		}
	];
}

export function relatedTools(tool: Tool, all: Tool[], limit = 6): Tool[] {
	const words = new Set(tool.keywords.map((k) => k.toLowerCase()));
	return all
		.filter((t) => t.slug !== tool.slug && t.status === 'ready')
		.map((t) => ({
			t,
			score: (t.category === tool.category ? 3 : 0) + t.keywords.filter((k) => words.has(k.toLowerCase())).length
		}))
		.filter((x) => x.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map((x) => x.t);
}
