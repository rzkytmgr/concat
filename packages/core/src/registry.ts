export type CategoryId =
	| 'text'
	| 'encoding'
	| 'number'
	| 'hash'
	| 'cipher'
	| 'generator'
	| 'web'
	| 'image'
	| 'files'
	| 'code';

export interface Category {
	id: CategoryId;
	name: string;
}

export interface ToolMeta {
	slug: string;
	name: string;
	headline?: string;
	description: string;
	category: CategoryId;
	keywords: string[];
	runtime: 'client' | 'server';
	status: 'ready' | 'planned';
}

export const categories: Category[] = [
	{ id: 'text', name: 'Text' },
	{ id: 'encoding', name: 'Encoding' },
	{ id: 'number', name: 'Numbers & time' },
	{ id: 'hash', name: 'Hashes & secrets' },
	{ id: 'cipher', name: 'Ciphers' },
	{ id: 'generator', name: 'Test data' },
	{ id: 'web', name: 'Web & data' },
	{ id: 'image', name: 'Images & color' },
	{ id: 'files', name: 'Files & PDF' },
	{ id: 'code', name: 'QR & barcodes' }
];

export const tools: ToolMeta[] = [
	{
		slug: 'case-converter',
		name: 'Case converter',
		headline: 'Case converter: camelCase, snake_case, kebab-case',
		description: 'Turn text into camelCase, snake_case, kebab-case, Title Case and other styles.',
		category: 'text',
		keywords: ['camel', 'snake', 'kebab', 'pascal', 'title', 'upper', 'lower', 'constant'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'slugify',
		name: 'Slug generator',
		headline: 'Slug generator for URLs',
		description: 'Make URL-friendly slugs, with accents removed and a separator of your choice.',
		category: 'text',
		keywords: ['slug', 'url', 'permalink', 'seo'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'word-counter',
		name: 'Word counter',
		description: 'Count words, characters, sentences, lines and bytes, with reading time and the most used words.',
		category: 'text',
		keywords: ['count', 'characters', 'length', 'reading time', 'statistics'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'sort-lines',
		name: 'Sort lines',
		headline: 'Sort lines and remove duplicates',
		description: 'Sort, deduplicate, shuffle or reverse lines, including natural number order.',
		category: 'text',
		keywords: ['sort', 'unique', 'dedupe', 'duplicate', 'shuffle', 'lines'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'whitespace',
		name: 'Whitespace cleaner',
		description: 'Trim lines, collapse spaces, drop empty lines, convert tabs, or strip whitespace entirely.',
		category: 'text',
		keywords: ['trim', 'spaces', 'tabs', 'remove', 'blank lines', 'strip'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'reverse',
		name: 'Reverse text',
		description: 'Reverse characters, word order or line order. Emoji and accents stay intact.',
		category: 'text',
		keywords: ['reverse', 'backwards', 'flip', 'mirror'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'repeat',
		name: 'Text repeater',
		headline: 'Text repeater',
		description: 'Repeat text a set number of times with a separator between copies.',
		category: 'text',
		keywords: ['repeat', 'duplicate', 'multiply', 'copies'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'text-diff',
		name: 'Text diff',
		headline: 'Text diff: compare two texts',
		description: 'Compare two texts by line, word or character, side by side or inline, and copy the result as a patch.',
		category: 'text',
		keywords: ['diff', 'compare', 'difference', 'changes', 'patch', 'merge'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'markdown',
		name: 'Markdown preview',
		headline: 'Markdown preview and Markdown to HTML',
		description: 'Write Markdown and see it rendered as you type, with tables, task lists and code blocks, then copy the HTML.',
		category: 'text',
		keywords: ['markdown', 'md', 'preview', 'gfm', 'readme', 'html', 'render'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'base64',
		name: 'Base64',
		headline: 'Base64 encode and decode',
		description: 'Encode text to Base64 or decode it back. Supports the URL-safe alphabet.',
		category: 'encoding',
		keywords: ['b64', 'encode', 'decode', 'url-safe'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'hex',
		name: 'Hex',
		headline: 'Text to hex converter',
		description: 'Convert text to hexadecimal bytes and back, with a choice of separators and UTF-8 handled properly.',
		category: 'encoding',
		keywords: ['hexadecimal', 'bytes'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'url-encode',
		name: 'URL encoder',
		headline: 'URL encode and decode',
		description: 'Percent-encode and decode strings for URLs, either a whole URL or a single query value.',
		category: 'encoding',
		keywords: ['percent', 'uri', 'query'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'html-entities',
		name: 'HTML entities',
		headline: 'HTML entities encode and decode',
		description: 'Escape and unescape HTML special characters, so text shows up as text instead of markup.',
		category: 'encoding',
		keywords: ['escape', 'html'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'base32',
		name: 'Base32 and Base58',
		headline: 'Base32 and Base58 encoder and decoder',
		description: 'Encode and decode Base32 (RFC 4648, hex and Crockford), Base58 and Base58Check, from text or hex.',
		category: 'encoding',
		keywords: ['base32', 'base58', 'base58check', 'crockford', 'bitcoin', 'encode', 'decode', 'totp'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'unicode',
		name: 'Unicode inspector',
		description: 'See every character in a piece of text with its code point, category, script and bytes, and find hidden or look-alike characters.',
		category: 'encoding',
		keywords: ['unicode', 'utf-8', 'code point', 'invisible', 'zero width', 'homoglyph', 'normalize', 'nfc', 'character'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'base-converter',
		name: 'Number base converter',
		description: 'Convert integers of any size between binary, octal, decimal, hex and any base up to 36.',
		category: 'number',
		keywords: ['binary', 'octal', 'decimal', 'hexadecimal', 'radix', 'base 2', 'base 8', 'base 16'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'binary-text',
		name: 'Text to binary',
		description: 'Turn text into 8-bit binary bytes and back. Characters outside ASCII are encoded as UTF-8 first.',
		category: 'encoding',
		keywords: ['binary', 'bits', 'bytes', '01'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'ascii',
		name: 'ASCII and Unicode codes',
		description: 'Show the character codes of text in decimal, hex, octal or binary, and turn codes back into text.',
		category: 'encoding',
		keywords: ['ascii', 'unicode', 'code point', 'char code', 'ord', 'chr'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'endianness',
		name: 'Endianness',
		headline: 'Endianness converter: big and little endian',
		description: 'Encode numbers as big-endian and little-endian bytes, or read bytes back as integers and floats.',
		category: 'number',
		keywords: ['endian', 'little endian', 'big endian', 'byte order', 'int32', 'uint64', 'float', 'swap'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'sha',
		name: 'SHA hash',
		headline: 'SHA-256, SHA-1 and SHA-512 hash generator',
		description: 'SHA-1, SHA-256, SHA-512, SHA-3 and Keccak-256 digests of text, one algorithm at a time.',
		category: 'hash',
		keywords: ['sha1', 'sha256', 'sha384', 'sha512', 'sha3', 'sha3-256', 'sha3-512', 'keccak', 'ethereum', 'digest', 'checksum'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'md5',
		name: 'MD5 hash',
		headline: 'MD5 hash generator',
		description: 'Get the MD5 digest of any text, in hex or Base64. Fine for legacy checksums, not for passwords.',
		category: 'hash',
		keywords: ['checksum', 'legacy'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'hmac',
		name: 'HMAC generator',
		headline: 'HMAC-SHA256 generator',
		description: 'Generate keyed message authentication codes with SHA-256, SHA-384, SHA-512 or SHA-1, for checking webhook signatures.',
		category: 'hash',
		keywords: ['mac', 'signature', 'sha256'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'checksum',
		name: 'File checksum',
		headline: 'File checksum: MD5, SHA-256, CRC32',
		description: 'Hash files with MD5, SHA-1, SHA-2, SHA3, BLAKE3 or CRC32 and check them against the value you expect.',
		category: 'hash',
		keywords: ['checksum', 'hash', 'file', 'verify', 'sha256', 'md5', 'crc32', 'blake3', 'integrity', 'download'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'aes-gcm',
		name: 'AES-GCM encryption',
		headline: 'AES-256-GCM encrypt and decrypt',
		description: 'Encrypt and decrypt text with a password (PBKDF2 + AES-256-GCM).',
		category: 'hash',
		keywords: ['aes', 'encrypt', 'decrypt', 'password', 'pbkdf2'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'caesar',
		name: 'Caesar / ROT13',
		headline: 'Caesar cipher and ROT13',
		description: 'Shift letters by any amount, ROT13 and ROT47 included, with every shift listed for cracking.',
		category: 'cipher',
		keywords: ['rot13','rot47','shift','caesar cipher','brute force'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'vigenere',
		name: 'Vigenère',
		headline: 'Vigenère cipher encoder and decoder',
		description: 'Encrypt and decrypt with a keyword, the classic polyalphabetic cipher.',
		category: 'cipher',
		keywords: ['vigenere','keyword','polyalphabetic'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'atbash',
		name: 'Atbash',
		headline: 'Atbash cipher encoder and decoder',
		description: 'Mirror the alphabet so A becomes Z and B becomes Y. Running it twice gives the original text back.',
		category: 'cipher',
		keywords: ['mirror','reverse alphabet','hebrew'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'rail-fence',
		name: 'Rail fence',
		headline: 'Rail fence cipher encoder and decoder',
		description: 'Write text in a zigzag over several rails and read it row by row.',
		category: 'cipher',
		keywords: ['zigzag','transposition','rails'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'xor',
		name: 'XOR cipher',
		headline: 'XOR cipher encoder and decoder',
		description: 'XOR text or bytes with a repeating key, in text, hex or Base64.',
		category: 'cipher',
		keywords: ['xor','bitwise','key','ctf'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'morse',
		name: 'Morse code',
		headline: 'Morse code translator',
		description: 'Translate text into Morse code dots and dashes, and Morse back into text.',
		category: 'encoding',
		keywords: ['morse','dots','dashes','telegraph','sos'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'markdown-table',
		name: 'Markdown table',
		headline: 'CSV to Markdown table converter',
		description: 'Turn CSV, TSV or cells copied from a spreadsheet into a neat Markdown table, or tidy an existing one.',
		category: 'web',
		keywords: ['csv','tsv','spreadsheet','excel','table','gfm'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'json-format',
		name: 'JSON formatter',
		headline: 'JSON formatter and validator',
		description: 'Pretty-print, minify or sort JSON, with errors that point to the line and column.',
		category: 'web',
		keywords: ['json','pretty','minify','beautify','validate','lint'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'json-schema',
		name: 'JSON Schema generator',
		headline: 'JSON Schema generator from JSON',
		description: 'Infer a JSON Schema (draft 2020-12) from a sample document.',
		category: 'web',
		keywords: ['json','schema','validation','infer','openapi'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'regex',
		name: 'Regex tester',
		headline: 'Regex tester for JavaScript',
		description: 'Try a JavaScript regular expression on your text, with highlighted matches, capture groups and replace.',
		category: 'web',
		keywords: ['regex', 'regexp', 'regular expression', 'pattern', 'match', 'replace', 'test'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'jwt',
		name: 'JWT decoder',
		description: 'Read the header and claims of a JSON Web Token, with expiry shown as real dates. Nothing is verified or sent anywhere.',
		category: 'web',
		keywords: ['jwt', 'token', 'json web token', 'bearer', 'claims', 'decode', 'oauth'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'data-convert',
		name: 'Data format converter',
		headline: 'JSON, YAML, CSV and XML converter',
		description: 'Convert between JSON, YAML, CSV and XML in any direction.',
		category: 'web',
		keywords: ['json', 'yaml', 'yml', 'csv', 'xml', 'convert', 'transform'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'json-diff',
		name: 'JSON diff',
		headline: 'JSON diff: compare two JSON documents',
		description: 'Compare two JSON documents by structure, list every changed path, and export the changes as a JSON Patch.',
		category: 'web',
		keywords: ['json', 'diff', 'compare', 'patch', 'rfc 6902', 'difference'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'sql-format',
		name: 'SQL formatter',
		description: 'Format SQL queries for PostgreSQL, MySQL, SQLite, BigQuery, SQL Server and other dialects.',
		category: 'web',
		keywords: ['sql', 'format', 'beautify', 'pretty', 'query', 'postgres', 'mysql'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'code-format',
		name: 'HTML, CSS and JS formatter',
		headline: 'HTML, CSS and JS beautifier and minifier',
		description: 'Beautify or minify HTML, CSS and JavaScript, and see how many bytes minifying saves.',
		category: 'web',
		keywords: ['html', 'css', 'javascript', 'js', 'beautify', 'minify', 'format', 'prettify', 'uglify'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'url-parser',
		name: 'URL parser',
		headline: 'URL parser and query string editor',
		description: 'Break a URL into scheme, host, path, query and fragment, edit the query parameters, and strip tracking tags.',
		category: 'web',
		keywords: ['url', 'uri', 'parse', 'query string', 'parameters', 'utm', 'tracking', 'link'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'api-key',
		name: 'API keys and tokens',
		description: 'Generate API keys with a prefix and checksum, plus random tokens, secrets, ULIDs and nano IDs.',
		category: 'hash',
		keywords: ['api','token','secret','key','ulid','nanoid','jwt','random'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'lorem',
		name: 'Lorem ipsum',
		headline: 'Lorem ipsum generator',
		description: 'Placeholder paragraphs, sentences or words, as plain text or HTML.',
		category: 'generator',
		keywords: ['lorem','ipsum','placeholder','dummy text','filler'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'fake-data',
		name: 'Fake data',
		headline: 'Fake data generator: JSON, CSV, SQL',
		description: 'Generate rows of realistic fake people, addresses and more as JSON, CSV or SQL.',
		category: 'generator',
		keywords: ['mock','fixture','seed','faker','dummy','json','csv','sql'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'test-cards',
		name: 'Fake card generator',
		headline: 'Test credit card number generator',
		description: 'Luhn-valid card numbers for testing payment forms, and a checker for any number.',
		category: 'generator',
		keywords: ['credit card','luhn','visa','mastercard','amex','fake card','validate'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'meta-tags',
		name: 'Meta tag generator',
		description: 'Write the title, description, Open Graph and X card tags for a page, with a preview.',
		category: 'web',
		keywords: ['seo','open graph','og','twitter','social','head'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'robots',
		name: 'robots.txt',
		headline: 'robots.txt generator and tester',
		description: 'Build a robots.txt, block AI crawlers, and test whether a URL is allowed.',
		category: 'web',
		keywords: ['robots','crawler','seo','sitemap','gptbot','disallow'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'htaccess',
		name: 'Apache .htaccess',
		headline: '.htaccess generator',
		description: 'Generate .htaccess rules for HTTPS, redirects, caching, compression and security headers.',
		category: 'web',
		keywords: ['apache','htaccess','redirect','rewrite','https','headers'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'gitignore',
		name: '.gitignore',
		headline: '.gitignore generator',
		description: 'Combine .gitignore templates for your languages, frameworks, editors and OS.',
		category: 'web',
		keywords: ['git','ignore','node','python','template'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'qr-code',
		name: 'QR code generator',
		description: 'Make QR codes for links, text, Wi-Fi, e-mail and phone numbers, and save them as SVG or PNG.',
		category: 'code',
		keywords: ['qr','wifi','url','scan'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'barcode',
		name: 'Barcode generator',
		description: 'Make Code 128, EAN-13, UPC, Code 39 and other barcodes as SVG or PNG.',
		category: 'code',
		keywords: ['ean','upc','code128','code39','itf','product'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'calculator',
		name: 'Calculator',
		description: 'A scientific calculator with history, degrees or radians, and an expression you can edit.',
		category: 'number',
		keywords: ['math','calc','scientific','arithmetic','percent','sin','sqrt'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'timestamp',
		name: 'Unix timestamp',
		headline: 'Unix timestamp converter',
		description: 'Convert Unix time in seconds, milliseconds, microseconds or nanoseconds to dates, and dates back.',
		category: 'number',
		keywords: ['epoch','unix','date','iso 8601','rfc 2822','time','convert'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'time-zones',
		name: 'Time zone converter',
		description: 'See one moment across time zones, with daylight saving handled, to plan calls and deploys.',
		category: 'number',
		keywords: ['timezone','tz','utc','gmt','meeting','world clock','dst'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'subnet',
		name: 'Subnet calculator',
		description: 'Work out the network, broadcast, host range and mask of an IPv4 or IPv6 CIDR block, and split it into smaller subnets.',
		category: 'number',
		keywords: ['cidr', 'subnet', 'ip', 'ipv4', 'ipv6', 'netmask', 'network', 'prefix', 'calculator'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'cron',
		name: 'Cron explainer',
		headline: 'Cron expression explainer',
		description: 'Read a cron expression in plain English and see the next times it will run.',
		category: 'number',
		keywords: ['cron', 'crontab', 'schedule', 'job', 'expression', 'next run'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'date-calc',
		name: 'Date calculator',
		description: 'Find the time between two dates in years, months and days, count working days, or add and subtract time from a date.',
		category: 'number',
		keywords: ['date', 'difference', 'between', 'days', 'working days', 'business days', 'add', 'subtract', 'age', 'duration'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'unit-converter',
		name: 'Unit converter',
		description: 'Convert length, weight, temperature, data sizes, speed, time, area, volume, pressure and energy.',
		category: 'number',
		keywords: ['unit', 'convert', 'length', 'weight', 'temperature', 'celsius', 'fahrenheit', 'km', 'miles', 'bytes', 'kg', 'lb'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'text-editor',
		name: 'Text editor',
		description: 'A plain-text editor with tabs that saves as you type. Open .txt files and download your work.',
		category: 'text',
		keywords: ['notepad','notes','txt','editor','scratchpad','tabs','draft'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'todo',
		name: 'To-do list',
		headline: 'To-do list in your browser',
		description: 'A simple to-do list kept in this browser, with filters and export.',
		category: 'text',
		keywords: ['todo','tasks','checklist','list'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-converter',
		name: 'Image converter',
		description: 'Make images smaller or change their format: JPEG, PNG, WebP and AVIF, plus HEIC, BMP and ICO in. Many files at once.',
		category: 'image',
		keywords: ['convert','compress','optimize','optimise','shrink','reduce','size','heic','jpg','jpeg','png','webp','avif','bmp','ico','format','iphone'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-resize',
		name: 'Crop, resize and rotate',
		description: 'Crop to a ratio, resize with Lanczos, rotate and flip, without the browser canvas touching your pixels.',
		category: 'image',
		keywords: ['crop','resize','scale','rotate','flip','aspect','ratio','dimensions'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-watermark',
		name: 'Add a watermark',
		description: 'Put text or a logo on an image, once or tiled, with your own opacity and position.',
		category: 'image',
		keywords: ['watermark','logo','copyright','stamp','overlay','text'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-sign',
		name: 'Add a signature',
		headline: 'Add a signature to an image',
		description: 'Draw or type a signature and place it on a scanned document or photo.',
		category: 'image',
		keywords: ['sign','signature','autograph','document','scan','handwriting'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-crop',
		name: 'Crop image',
		headline: 'Image cropper',
		description: 'Crop, rotate and flip an image to a free or fixed aspect ratio, then save it as PNG, JPEG or WebP.',
		category: 'image',
		keywords: ['crop', 'cut', 'trim', 'rotate', 'flip', 'aspect ratio', 'square', 'image'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'svg-optimize',
		name: 'SVG optimizer',
		headline: 'SVG optimizer and minifier',
		description: 'Shrink SVG files with SVGO and compare the result with the original before saving.',
		category: 'image',
		keywords: ['svg', 'optimize', 'minify', 'svgo', 'compress', 'vector'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'favicon',
		name: 'Favicon and ICO',
		headline: 'Favicon generator and ICO converter',
		description: 'Make a multi-size .ico from an image, or open an .ico and save each size as PNG.',
		category: 'image',
		keywords: ['ico','favicon','icon','png','convert','sizes'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'exif',
		name: 'EXIF viewer and remover',
		description: 'See camera, date and GPS metadata, and remove it without re-encoding the image.',
		category: 'image',
		keywords: ['exif','metadata','gps','location','privacy','strip','remove','xmp','iptc','icc','camera'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'color-palette',
		name: 'Color palette',
		description: 'Build a tint and shade scale from one color, plus complementary and other harmonies.',
		category: 'image',
		keywords: ['palette','scale','tailwind','shades','tints','harmony','oklch'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'gradient',
		name: 'Gradient generator',
		description: 'Build linear, radial and conic CSS gradients with any number of color stops.',
		category: 'image',
		keywords: ['gradient', 'css', 'linear', 'radial', 'conic', 'background', 'color'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-colors',
		name: 'Pick colors from an image',
		headline: 'Color picker from image',
		description: 'Click any pixel of an image to get its color, and pull out its main colors as a palette.',
		category: 'image',
		keywords: ['eyedropper', 'color picker', 'palette', 'dominant', 'extract', 'image', 'pixel'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'image-base64',
		name: 'Image to Base64',
		headline: 'Image to Base64 converter and decoder',
		description: 'Turn an image into a Base64 data URI for CSS, HTML or Markdown, or paste Base64 to see and download the image.',
		category: 'image',
		keywords: ['base64', 'data uri', 'data url', 'inline image', 'encode', 'decode', 'image', 'svg', 'css', 'img src'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'color-converter',
		name: 'Color converter',
		headline: 'Color converter: HEX, RGB, HSL, OKLCH',
		description: 'Convert colors between hex, RGB, HSL, HWB, OKLCH and CMYK, with a live preview.',
		category: 'image',
		keywords: ['hex','rgb','hsl','oklch','cmyk','convert'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'contrast',
		name: 'Contrast checker',
		headline: 'WCAG color contrast checker',
		description: 'Check the WCAG contrast ratio of text against a background color, and see which AA and AAA levels it passes.',
		category: 'image',
		keywords: ['wcag','a11y','accessibility','contrast','aa','aaa'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'archive',
		name: 'Zip and unzip',
		description: 'Pack files and folders into .zip, .tar.gz, .tar or .gz, or open one to preview and save what is inside.',
		category: 'files',
		keywords: ['zip','unzip','tar','tgz','gzip','gz','archive','compress','extract','decompress','folder'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'pdf-merge',
		name: 'Merge PDFs',
		headline: 'Merge PDF files',
		description: 'Join several PDFs into one, in the order you choose, optionally taking only some pages from each.',
		category: 'files',
		keywords: ['pdf','merge','combine','join','append','concatenate'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'pdf-split',
		name: 'Split PDF',
		headline: 'Split a PDF into pages',
		description: 'Cut a PDF into single pages, fixed-size parts or your own page ranges, or pull out just the pages you need.',
		category: 'files',
		keywords: ['pdf','split','extract','pages','separate','range','cut'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'pdf-pages',
		name: 'Organize PDF pages',
		description: 'See every page as a thumbnail, then rotate, delete or drag pages into a new order and save the PDF.',
		category: 'files',
		keywords: ['pdf','rotate','delete','remove','reorder','organize','organise','pages','sort','thumbnail'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'images-to-pdf',
		name: 'Images to PDF',
		description: 'Turn JPEG, PNG and WebP images into one PDF, one image per page, with page size, margins and orientation.',
		category: 'files',
		keywords: ['pdf','image','jpg','jpeg','png','webp','photo','scan','convert','combine'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'qr-reader',
		name: 'QR reader',
		headline: 'QR code reader and scanner',
		description: 'Read a QR code with your camera, or from an image you upload or paste.',
		category: 'code',
		keywords: ['qr','scan','scanner','decode','camera','read'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'uuid',
		name: 'UUID generator',
		description: 'Generate random v4 and time-ordered v7 UUIDs, or inspect an existing one.',
		category: 'generator',
		keywords: ['guid', 'id', 'v4', 'v7'],
		runtime: 'client',
		status: 'ready'
	},
	{
		slug: 'password',
		name: 'Password generator',
		description: 'Generate strong random passwords and see how many bits of entropy they carry.',
		category: 'hash',
		keywords: ['random', 'secret', 'passphrase', 'strong'],
		runtime: 'client',
		status: 'ready'
	}
];

export function getTool(slug: string): ToolMeta | undefined {
	return tools.find((t) => t.slug === slug);
}

export function searchTools(query: string, list: ToolMeta[] = tools): ToolMeta[] {
	const q = query.trim().toLowerCase();
	if (!q) return list;
	return list.filter((t) =>
		[t.name, t.description, t.slug, ...t.keywords].some((s) => s.toLowerCase().includes(q))
	);
}

export const movedTools: Record<string, string> = {
	'image-compressor': 'image-converter',
	sha3: 'sha'
};

export function suggestTools(text: string, limit = 4, list: ToolMeta[] = tools): ToolMeta[] {
	const words = text
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((w) => w.length >= 2 && !['tools', 'the', 'and', 'what', 'this', 'that', 'with', 'for', 'www', 'http', 'https', 'html', 'index', 'is', 'of', 'to', 'in', 'on', 'at', 'my', 'it', 'an', 'or', 'be', 'me', 'we', 'do', 'go'].includes(w));
	if (!words.length) return [];
	const scored = list
		.filter((t) => t.status === 'ready')
		.map((t) => {
			const hay = [t.slug, t.name, ...t.keywords].join(' ').toLowerCase();
			const score = words.reduce((n, w) => n + (t.slug === w ? 3 : hay.includes(w) ? 1 : 0), 0);
			return { t, score };
		})
		.filter((x) => x.score > 0)
		.sort((a, b) => b.score - a.score);
	return scored.slice(0, limit).map((x) => x.t);
}
