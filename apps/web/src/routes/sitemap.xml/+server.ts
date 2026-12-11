import { categories, tools } from '@concat/core';
import { absolute, categoryPath, toolPath } from '#lib/site.js';

export const prerender = true;
export const trailingSlash = 'never';

export function GET() {
	const urls = [absolute('/'), ...categories.map((c) => absolute(categoryPath(c.id))), ...tools.filter((t) => t.status === 'ready').map((t) => absolute(toolPath(t.slug)))];
	const body =
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
		urls.map((u) => `\t<url><loc>${u}</loc></url>`).join('\n') +
		'\n</urlset>\n';
	return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
