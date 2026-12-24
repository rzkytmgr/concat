<script lang="ts">
	import { categories, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import BrandMark from './BrandMark.svelte';
	import { APP_VERSION, REPO_URL, SITE_NAME } from '#lib/site.js';

	// Every ready tool, grouped by category in registry order. The footer doubles as a
	// sitemap, so each tool is one plain link away from any page.
	const groups = categories
		.map((c) => ({ ...c, items: tools.filter((t) => t.category === c.id && t.status === 'ready') }))
		.filter((c) => c.items.length > 0);

	const year = new Date().getFullYear();
</script>

<footer class="site-foot">
	<div class="foot-inner">
		<div class="foot-top">
			<div class="foot-brand">
				<a class="brand" href={resolve('/')}><BrandMark size={26} />{SITE_NAME}</a>
				<p>Free tools that run in your browser. No uploads, no accounts.</p>
			</div>

			<nav class="foot-tools" aria-label="All tools by category">
				<p class="foot-title">Tools</p>
				<div class="foot-cols">
					{#each groups as group (group.id)}
						<section class="foot-group" aria-labelledby="foot-{group.id}">
							<h2 id="foot-{group.id}">
								<a href={resolve('/category/[id]', { id: group.id }) + '/'}>{group.name}</a>
							</h2>
							<ul>
								{#each group.items as tool (tool.slug)}
									<li><a href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>{tool.name}</a></li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
			</nav>

			<nav class="foot-project" aria-label="Project">
				<p class="foot-title">Project</p>
				<ul>
					<li><a href={resolve('/')}>All tools</a></li>
					<li><a href={REPO_URL} target="_blank" rel="noopener">Source on GitHub</a></li>
					<li><a href="{REPO_URL}/issues/new/choose" target="_blank" rel="noopener">Report an issue</a></li>
					<li><a href="{REPO_URL}/blob/master/LICENSE" target="_blank" rel="noopener">License</a></li>
				</ul>
			</nav>
		</div>

		<div class="foot-bottom">
			<span>© {year} {SITE_NAME}. Open source under the Apache 2.0 license.</span>
			<span class="version">v{APP_VERSION}</span>
		</div>
	</div>
</footer>

<style>
	/* Same side padding and page width as the main content, so the columns line up with it. */
	.site-foot {
		padding: 56px 64px 32px;
		border-top: 1px solid var(--line);
		background: var(--card);
	}
	.foot-inner {
		max-width: var(--page-max);
		margin: 0 auto;
	}
	.foot-top {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr) 160px;
		gap: 48px;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-size: 17px;
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--text);
	}
	.foot-brand p {
		max-width: 30ch;
		margin: 14px 0 0;
		font-size: 14px;
		line-height: 1.55;
		color: var(--muted);
	}
	.foot-title {
		margin: 4px 0 18px;
		font-size: 14px;
		font-weight: 600;
		color: var(--text);
	}
	/* Categories flow down three columns; a group never splits across two. */
	.foot-cols {
		columns: 3;
		column-gap: 32px;
	}
	.foot-group {
		break-inside: avoid;
		margin-bottom: 28px;
	}
	.foot-group h2 {
		margin: 0 0 10px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--faint);
	}
	.foot-group h2 a {
		color: inherit;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li a {
		font-size: 14px;
		color: var(--muted);
		transition: color 0.12s ease;
	}
	li a:hover,
	.foot-group h2 a:hover {
		color: var(--text);
	}
	.foot-bottom {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 24px;
		margin-top: 28px;
		padding-top: 24px;
		border-top: 1px solid var(--line);
		font-size: 13.5px;
		color: var(--faint);
	}
	.version {
		font-family: var(--font-mono);
		font-size: 12.5px;
	}

	@media (max-width: 1200px) {
		.site-foot {
			padding: 48px 40px 28px;
		}
		.foot-top {
			grid-template-columns: minmax(0, 1fr) 160px;
		}
		.foot-brand {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 960px) {
		.site-foot {
			padding: 40px 20px 24px;
		}
		.foot-top {
			grid-template-columns: minmax(0, 1fr);
			gap: 36px;
		}
		.foot-cols {
			columns: 2;
			column-gap: 24px;
		}
	}
</style>
