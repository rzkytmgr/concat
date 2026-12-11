import { error } from '@sveltejs/kit';
import { categories, tools } from '@concat/core';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => categories.map((c) => ({ id: c.id }));

export const load: PageLoad = ({ params }) => {
	const category = categories.find((c) => c.id === params.id);
	if (!category) error(404, 'Category not found');
	return { category, items: tools.filter((t) => t.category === category.id && t.status === 'ready') };
};
