import { absolute } from '#lib/site.js';

export const prerender = true;
export const trailingSlash = 'never';

export function GET() {
	return new Response(`User-agent: *\nDisallow:\n\nSitemap: ${absolute('/sitemap.xml')}\n`, { headers: { 'Content-Type': 'text/plain' } });
}
