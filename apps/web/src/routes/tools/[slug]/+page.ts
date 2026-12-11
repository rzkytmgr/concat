import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { building } from '$app/env';
import { getTool, movedTools, tools } from '@concat/core';
import { loadTool } from '#lib/tools/index.js';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => [...tools.map((t) => t.slug), ...Object.keys(movedTools)].map((slug) => ({ slug }));

export const load: PageLoad = async ({ params }) => {
	const moved = movedTools[params.slug];
	if (moved && !building) redirect(308, resolve('/tools/[slug]', { slug: moved }) + '/');
	const tool = getTool(moved ?? params.slug);
	if (!tool) error(404, 'Tool not found');
	if (moved) return { tool, component: null, movedTo: moved };
	return { tool, component: await loadTool(tool.slug), movedTo: null };
};
