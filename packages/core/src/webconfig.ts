
const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export interface MetaOptions {
	title: string;
	description: string;
	url?: string;
	image?: string;
	imageAlt?: string;
	siteName?: string;
	type?: 'website' | 'article' | 'product' | 'profile';
	locale?: string;
	twitterCard?: 'summary' | 'summary_large_image';
	twitterSite?: string;
	themeColor?: string;
	author?: string;
	noindex?: boolean;
}

export function metaTags(o: MetaOptions): string {
	const out: string[] = [];
	const add = (cond: unknown, line: string) => cond && out.push(line);
	const handle = (h?: string) => (h ? (h.startsWith('@') ? h : '@' + h) : '');

	add(true, '<meta charset="utf-8" />');
	add(true, '<meta name="viewport" content="width=device-width, initial-scale=1" />');
	add(o.title, `<title>${text(o.title)}</title>`);
	add(o.description, `<meta name="description" content="${attr(o.description)}" />`);
	add(o.author, `<meta name="author" content="${attr(o.author ?? '')}" />`);
	add(o.noindex, '<meta name="robots" content="noindex, nofollow" />');
	add(o.url, `<link rel="canonical" href="${attr(o.url ?? '')}" />`);
	add(o.themeColor, `<meta name="theme-color" content="${attr(o.themeColor ?? '')}" />`);

	out.push('', '<!-- Open Graph: Facebook, LinkedIn, Slack, Discord… -->');
	add(true, `<meta property="og:type" content="${o.type ?? 'website'}" />`);
	add(o.title, `<meta property="og:title" content="${attr(o.title)}" />`);
	add(o.description, `<meta property="og:description" content="${attr(o.description)}" />`);
	add(o.url, `<meta property="og:url" content="${attr(o.url ?? '')}" />`);
	add(o.siteName, `<meta property="og:site_name" content="${attr(o.siteName ?? '')}" />`);
	add(o.locale, `<meta property="og:locale" content="${attr(o.locale ?? '')}" />`);
	add(o.image, `<meta property="og:image" content="${attr(o.image ?? '')}" />`);
	add(o.image && o.imageAlt, `<meta property="og:image:alt" content="${attr(o.imageAlt ?? '')}" />`);

	out.push('', '<!-- X (Twitter) falls back to og: tags for title, description and image -->');
	add(true, `<meta name="twitter:card" content="${o.twitterCard ?? (o.image ? 'summary_large_image' : 'summary')}" />`);
	add(o.twitterSite, `<meta name="twitter:site" content="${attr(handle(o.twitterSite))}" />`);
	return out.join('\n');
}

export interface RobotsGroup {
	userAgents: string[];
	allow: string[];
	disallow: string[];
	crawlDelay?: number;
}

export interface RobotsOptions {
	groups: RobotsGroup[];
	sitemaps: string[];
}

export const aiCrawlers = [
	'GPTBot',
	'ClaudeBot',
	'CCBot',
	'Google-Extended',
	'Applebot-Extended',
	'PerplexityBot',
	'Bytespider',
	'meta-externalagent',
	'Amazonbot',
	'cohere-ai'
];

export function robotsTxt({ groups, sitemaps }: RobotsOptions): string {
	const blocks = groups
		.filter((g) => g.userAgents.some((u) => u.trim()))
		.map((g) => {
			const lines = g.userAgents.filter((u) => u.trim()).map((u) => `User-agent: ${u.trim()}`);
			for (const p of g.disallow) lines.push(p.trim() ? `Disallow: ${p.trim()}` : 'Disallow:');
			for (const p of g.allow.filter((p) => p.trim())) lines.push(`Allow: ${p.trim()}`);
			if (g.crawlDelay) lines.push(`Crawl-delay: ${g.crawlDelay}`);
			return lines.join('\n');
		});
	const maps = sitemaps.filter((s) => s.trim()).map((s) => `Sitemap: ${s.trim()}`);
	return [...blocks, ...(maps.length ? [maps.join('\n')] : [])].join('\n\n') + '\n';
}

function ruleToRegex(rule: string): RegExp {
	const anchored = rule.endsWith('$');
	const body = (anchored ? rule.slice(0, -1) : rule)
		.split('*')
		.map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
		.join('.*');
	return new RegExp('^' + body + (anchored ? '$' : ''));
}

export interface RobotsVerdict {
	allowed: boolean;
	rule?: string;
	group?: string;
}

export function robotsCheck({ groups }: RobotsOptions, userAgent: string, path: string): RobotsVerdict {
	const ua = userAgent.trim().toLowerCase();
	const named = groups.filter((g) => g.userAgents.some((u) => u.trim() !== '*' && ua.includes(u.trim().toLowerCase()) && u.trim()));
	const applicable = named.length ? named : groups.filter((g) => g.userAgents.some((u) => u.trim() === '*'));
	if (!applicable.length) return { allowed: true };

	const p = path.startsWith('/') ? path : '/' + path;
	let best: { len: number; allow: boolean; rule: string; group: string } | undefined;
	for (const g of applicable) {
		const group = g.userAgents.filter((u) => u.trim()).join(', ');
		const rules = [
			...g.allow.map((r) => ({ r: r.trim(), allow: true })),
			...g.disallow.map((r) => ({ r: r.trim(), allow: false }))
		];
		for (const { r, allow } of rules) {
			if (!r || !ruleToRegex(r).test(p)) continue;
			if (!best || r.length > best.len || (r.length === best.len && allow && !best.allow)) {
				best = { len: r.length, allow, rule: `${allow ? 'Allow' : 'Disallow'}: ${r}`, group };
			}
		}
	}
	return best ? { allowed: best.allow, rule: best.rule, group: best.group } : { allowed: true };
}

export interface HtaccessOptions {
	https?: boolean;
	www?: 'keep' | 'add' | 'remove';
	trailingSlash?: 'keep' | 'add' | 'remove';
	spaFallback?: boolean;
	errorPages?: { code: number; path: string }[];
	redirects?: { from: string; to: string; code: 301 | 302 }[];
	compression?: boolean;
	caching?: boolean;
	securityHeaders?: boolean;
	hsts?: boolean;
	noIndexes?: boolean;
	blockDotfiles?: boolean;
	corsFonts?: boolean;
}

export function htaccess(o: HtaccessOptions): string {
	const sections: string[] = [];
	const rewrite: string[] = [];

	if (o.https) {
		rewrite.push(
			'# Send every request to HTTPS',
			'RewriteCond %{HTTPS} off',
			'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]'
		);
	}
	if (o.www === 'add') {
		rewrite.push(
			'# Add www.',
			'RewriteCond %{HTTP_HOST} !^www\\. [NC]',
			'RewriteRule ^ https://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]'
		);
	} else if (o.www === 'remove') {
		rewrite.push(
			'# Remove www.',
			'RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]',
			'RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]'
		);
	}
	if (o.trailingSlash === 'remove') {
		rewrite.push(
			'# Remove the trailing slash from anything that is not a directory',
			'RewriteCond %{REQUEST_FILENAME} !-d',
			'RewriteRule ^(.+)/$ /$1 [L,R=301]'
		);
	} else if (o.trailingSlash === 'add') {
		rewrite.push(
			'# Add a trailing slash to paths that are not files',
			'RewriteCond %{REQUEST_FILENAME} !-f',
			'RewriteCond %{REQUEST_URI} !/$',
			'RewriteRule ^(.*)$ /$1/ [L,R=301]'
		);
	}
	if (o.spaFallback) {
		rewrite.push(
			'# Single-page app: serve index.html for paths that are not real files or folders',
			'RewriteCond %{REQUEST_FILENAME} !-f',
			'RewriteCond %{REQUEST_FILENAME} !-d',
			'RewriteRule ^ index.html [L]'
		);
	}
	if (rewrite.length) {
		sections.push(['<IfModule mod_rewrite.c>', '  RewriteEngine On', ...rewrite.map((l) => (l ? '  ' + l : l))]
			.join('\n')
			.replace(/\n {2}#/g, '\n\n  #') + '\n</IfModule>');
	}

	const redirects = (o.redirects ?? []).filter((r) => r.from.trim() && r.to.trim());
	if (redirects.length) {
		sections.push(['# Redirects', ...redirects.map((r) => `Redirect ${r.code} ${r.from.trim()} ${r.to.trim()}`)].join('\n'));
	}

	const errors = (o.errorPages ?? []).filter((e) => e.path.trim());
	if (errors.length) sections.push(['# Error pages', ...errors.map((e) => `ErrorDocument ${e.code} ${e.path.trim()}`)].join('\n'));

	if (o.noIndexes) sections.push('# Don’t list folder contents\nOptions -Indexes');

	if (o.blockDotfiles) {
		sections.push(
			[
				'# Block hidden files like .env and .git, but keep .well-known reachable',
				'<IfModule mod_rewrite.c>',
				'  RewriteEngine On',
				'  RewriteRule "(^|/)\\.(?!well-known/)" - [F]',
				'</IfModule>'
			].join('\n')
		);
	}

	if (o.securityHeaders || o.hsts) {
		const h = ['<IfModule mod_headers.c>'];
		if (o.securityHeaders) {
			h.push(
				'  Header always set X-Content-Type-Options "nosniff"',
				'  Header always set X-Frame-Options "SAMEORIGIN"',
				'  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
				'  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"'
			);
		}
		if (o.hsts) {
			h.push('  # Only once HTTPS works everywhere: browsers remember this for a year', '  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"');
		}
		h.push('</IfModule>');
		sections.push('# Security headers\n' + h.join('\n'));
	}

	if (o.corsFonts) {
		sections.push(
			[
				'# Let other origins load web fonts',
				'<IfModule mod_headers.c>',
				'  <FilesMatch "\\.(woff2?|ttf|otf|eot)$">',
				'    Header set Access-Control-Allow-Origin "*"',
				'  </FilesMatch>',
				'</IfModule>'
			].join('\n')
		);
	}

	if (o.compression) {
		sections.push(
			[
				'# Compress text responses',
				'<IfModule mod_deflate.c>',
				'  AddOutputFilterByType DEFLATE text/html text/css text/plain text/xml text/javascript',
				'  AddOutputFilterByType DEFLATE application/javascript application/json application/xml image/svg+xml',
				'</IfModule>'
			].join('\n')
		);
	}

	if (o.caching) {
		sections.push(
			[
				'# Browser caching',
				'<IfModule mod_expires.c>',
				'  ExpiresActive On',
				'  ExpiresDefault "access plus 1 hour"',
				'  ExpiresByType text/html "access plus 0 seconds"',
				'  ExpiresByType text/css "access plus 1 month"',
				'  ExpiresByType text/javascript "access plus 1 month"',
				'  ExpiresByType application/javascript "access plus 1 month"',
				'  ExpiresByType image/svg+xml "access plus 1 month"',
				'  ExpiresByType image/webp "access plus 6 months"',
				'  ExpiresByType image/png "access plus 6 months"',
				'  ExpiresByType image/jpeg "access plus 6 months"',
				'  ExpiresByType font/woff2 "access plus 1 year"',
				'</IfModule>'
			].join('\n')
		);
	}

	return sections.length ? sections.join('\n\n') + '\n' : '';
}

export interface GitignoreTemplate {
	id: string;
	name: string;
	group: 'Languages' | 'Frameworks' | 'Tools' | 'Systems';
	lines: string[];
}

export const gitignoreTemplates: GitignoreTemplate[] = [
	{ id: 'node', name: 'Node', group: 'Languages', lines: ['node_modules/', 'npm-debug.log*', 'yarn-debug.log*', 'yarn-error.log*', 'pnpm-debug.log*', '.npm/', '.yarn/cache', '.pnp.*', '*.tsbuildinfo', 'coverage/', 'dist/'] },
	{ id: 'python', name: 'Python', group: 'Languages', lines: ['__pycache__/', '*.py[cod]', '*.egg-info/', '.venv/', 'venv/', 'build/', 'dist/', '.pytest_cache/', '.mypy_cache/', '.ruff_cache/', '.coverage', 'htmlcov/', '.ipynb_checkpoints/'] },
	{ id: 'go', name: 'Go', group: 'Languages', lines: ['/bin/', '*.exe', '*.test', '*.out', 'go.work.sum', 'vendor/'] },
	{ id: 'rust', name: 'Rust', group: 'Languages', lines: ['target/', '**/*.rs.bk', '*.pdb'] },
	{ id: 'java', name: 'Java / Kotlin', group: 'Languages', lines: ['*.class', '*.jar', '*.war', 'target/', 'build/', '.gradle/', 'out/', 'hs_err_pid*'] },
	{ id: 'dotnet', name: '.NET', group: 'Languages', lines: ['bin/', 'obj/', '*.user', '*.suo', '.vs/', 'TestResults/'] },
	{ id: 'php', name: 'PHP / Composer', group: 'Languages', lines: ['vendor/', '.phpunit.result.cache', '.php-cs-fixer.cache'] },
	{ id: 'ruby', name: 'Ruby', group: 'Languages', lines: ['/.bundle/', 'vendor/bundle/', 'log/*.log', 'tmp/', '.byebug_history'] },
	{ id: 'dart', name: 'Dart / Flutter', group: 'Languages', lines: ['.dart_tool/', '.packages', 'build/', '.flutter-plugins', '.flutter-plugins-dependencies'] },
	{ id: 'swift', name: 'Swift / Xcode', group: 'Languages', lines: ['xcuserdata/', 'DerivedData/', '*.xcuserstate', '.build/', 'Pods/'] },
	{ id: 'sveltekit', name: 'SvelteKit', group: 'Frameworks', lines: ['.svelte-kit/', 'build/', '/package', 'vite.config.*.timestamp-*'] },
	{ id: 'next', name: 'Next.js', group: 'Frameworks', lines: ['.next/', 'out/', 'next-env.d.ts', '.vercel/'] },
	{ id: 'nuxt', name: 'Nuxt', group: 'Frameworks', lines: ['.nuxt/', '.output/', '.data/', '.nitro/'] },
	{ id: 'astro', name: 'Astro', group: 'Frameworks', lines: ['.astro/', 'dist/'] },
	{ id: 'laravel', name: 'Laravel', group: 'Frameworks', lines: ['/vendor', '/node_modules', '/public/build', '/public/hot', '/public/storage', '/storage/*.key', 'Homestead.json'] },
	{ id: 'django', name: 'Django', group: 'Frameworks', lines: ['*.log', 'local_settings.py', 'db.sqlite3', 'db.sqlite3-journal', 'media/', 'staticfiles/'] },
	{ id: 'env', name: 'Environment files', group: 'Tools', lines: ['.env', '.env.*', '!.env.example', '!.env.sample'] },
	{ id: 'logs', name: 'Logs and temp files', group: 'Tools', lines: ['*.log', 'logs/', 'tmp/', '*.tmp', '*.swp'] },
	{ id: 'vscode', name: 'VS Code', group: 'Tools', lines: ['.vscode/*', '!.vscode/settings.json', '!.vscode/extensions.json', '!.vscode/launch.json', '*.code-workspace'] },
	{ id: 'jetbrains', name: 'JetBrains IDEs', group: 'Tools', lines: ['.idea/', '*.iml', '*.ipr', '*.iws'] },
	{ id: 'terraform', name: 'Terraform', group: 'Tools', lines: ['.terraform/', '*.tfstate', '*.tfstate.*', 'crash.log', '*.tfvars', '!*.tfvars.example', '.terraform.lock.hcl'] },
	{ id: 'docker', name: 'Docker', group: 'Tools', lines: ['docker-compose.override.yml', '.docker/'] },
	{ id: 'macos', name: 'macOS', group: 'Systems', lines: ['.DS_Store', '.AppleDouble', '.LSOverride', '._*', '.Spotlight-V100', '.Trashes'] },
	{ id: 'windows', name: 'Windows', group: 'Systems', lines: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk'] },
	{ id: 'linux', name: 'Linux', group: 'Systems', lines: ['*~', '.directory', '.Trash-*', '.nfs*'] }
];

export function gitignore(ids: string[], extra = ''): string {
	const seen = new Set<string>();
	const sections: string[] = [];
	for (const t of gitignoreTemplates.filter((t) => ids.includes(t.id))) {
		const fresh = t.lines.filter((l) => !seen.has(l));
		fresh.forEach((l) => seen.add(l));
		if (fresh.length) sections.push([`# ${t.name}`, ...fresh].join('\n'));
	}
	const own = extra
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter((l) => l && !seen.has(l));
	if (own.length) sections.push(['# Project', ...own].join('\n'));
	return sections.length ? sections.join('\n\n') + '\n' : '';
}
