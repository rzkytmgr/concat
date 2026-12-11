<script lang="ts">
	import { aiCrawlers, robotsCheck, robotsTxt, type RobotsGroup } from '@concat/core';
	import OutputCard from '#lib/components/OutputCard.svelte';

	interface Draft {
		agents: string;
		disallow: string;
		allow: string;
		delay: string;
	}

	let groups = $state<Draft[]>([{ agents: '*', disallow: '/admin/\n/cart', allow: '', delay: '' }]);
	let sitemaps = $state('https://example.com/sitemap.xml');

	const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
	const opts = $derived({
		groups: groups.map(
			(g): RobotsGroup => ({
				userAgents: g.agents.split(/[\n,]/).map((a) => a.trim()).filter(Boolean),
				disallow: lines(g.disallow).length || lines(g.allow).length ? lines(g.disallow) : [''],
				allow: lines(g.allow),
				crawlDelay: Number(g.delay) || undefined
			})
		),
		sitemaps: lines(sitemaps)
	});
	const output = $derived(robotsTxt(opts));

	function preset(kind: 'open' | 'closed' | 'ai') {
		if (kind === 'open') groups = [{ agents: '*', disallow: '', allow: '', delay: '' }];
		if (kind === 'closed') groups = [{ agents: '*', disallow: '/', allow: '', delay: '' }];
		if (kind === 'ai') {
			const rest = groups.filter((g) => !aiCrawlers.some((a) => g.agents.includes(a)));
			groups = [...rest, { agents: aiCrawlers.join('\n'), disallow: '/', allow: '', delay: '' }];
		}
	}

	const shortGroup = (g = '') => {
		const names = g.split(', ');
		return names.length > 2 ? `${names[0]} + ${names.length - 1} more` : g;
	};

	let testAgent = $state('Googlebot');
	let testPath = $state('/admin/settings');
	const verdict = $derived(testPath.trim() ? robotsCheck(opts, testAgent || '*', testPath.trim()) : null);
</script>

<div class="toolbar">
	<span class="field-label">Start from</span>
	<button type="button" class="btn quiet" onclick={() => preset('open')}>Allow everything</button>
	<button type="button" class="btn quiet" onclick={() => preset('closed')}>Block everything</button>
	<button type="button" class="btn quiet" onclick={() => preset('ai')}>Add “block AI crawlers”</button>
</div>

<div class="layout">
	<div class="groups">
		{#each groups as g, i (i)}
			<section class="card">
				<div class="card-head">
					<h2 class="card-title">Group {i + 1}</h2>
					<div class="card-actions">
						<button type="button" class="btn quiet" onclick={() => groups.splice(i, 1)} disabled={groups.length === 1}>Remove</button>
					</div>
				</div>
				<div class="card-body form">
					<div class="field">
						<label class="field-label" for="r-ua-{i}">User agents</label>
						<textarea id="r-ua-{i}" class="input area is-data" rows="2" bind:value={g.agents} spellcheck="false"></textarea>
						<span class="field-help"><code>*</code> means every crawler. One per line.</span>
					</div>
					<div class="two">
						<div class="field">
							<label class="field-label" for="r-dis-{i}">Disallow</label>
							<textarea id="r-dis-{i}" class="input area is-data" rows="4" bind:value={g.disallow} spellcheck="false" placeholder="/private/"></textarea>
						</div>
						<div class="field">
							<label class="field-label" for="r-allow-{i}">Allow</label>
							<textarea id="r-allow-{i}" class="input area is-data" rows="4" bind:value={g.allow} spellcheck="false" placeholder="/private/press/"></textarea>
						</div>
					</div>
					<div class="field">
						<label class="field-label" for="r-delay-{i}">Crawl-delay (seconds)</label>
						<input id="r-delay-{i}" class="input num" type="number" min="0" bind:value={g.delay} placeholder="None" />
					</div>
				</div>
			</section>
		{/each}
		<button type="button" class="btn add" onclick={() => groups.push({ agents: '', disallow: '', allow: '', delay: '' })}>Add a group</button>
		<section class="card">
			<div class="card-body">
				<div class="field">
					<label class="field-label" for="r-maps">Sitemaps</label>
					<textarea id="r-maps" class="input area is-data" rows="2" bind:value={sitemaps} spellcheck="false"></textarea>
					<span class="field-help">Full URLs, one per line.</span>
				</div>
			</div>
		</section>
	</div>

	<div class="side">
		<OutputCard id="robots-out" lang="robots" title="robots.txt" value={output} filename="robots.txt" rows={14} />
		<section class="card" aria-labelledby="r-test">
			<div class="card-head"><h2 class="card-title" id="r-test">Test a URL</h2></div>
			<div class="card-body">
				<div class="two">
					<div class="field">
						<label class="field-label" for="r-t-ua">Crawler</label>
						<input id="r-t-ua" class="input" bind:value={testAgent} spellcheck="false" />
					</div>
					<div class="field">
						<label class="field-label" for="r-t-path">Path</label>
						<input id="r-t-path" class="input is-data" bind:value={testPath} spellcheck="false" />
					</div>
				</div>
				{#if verdict}
					<p class="verdict" class:blocked={!verdict.allowed}>
						<strong>{verdict.allowed ? 'Allowed' : 'Blocked'}</strong>
						{#if verdict.rule}by <code>{verdict.rule}</code> in the <code>{shortGroup(verdict.group)}</code> group{:else}no rule matches{/if}
					</p>
				{/if}
			</div>
		</section>
	</div>
</div>

<div class="notes">
	<p>
		A crawler follows only the most specific group that names it and ignores <code>*</code> after that, so rules for
		everyone aren’t inherited by a named group. Within a group the longest matching path wins, and <code>Allow</code>
		wins a tie. <code>*</code> matches any run of characters and <code>$</code> anchors the end. The tester follows
		RFC 9309, which is how Google and Bing read the file.
	</p>
	<p>
		robots.txt is a request, not access control: well-behaved crawlers honour it, others don’t, and anyone can read the
		file and see the paths you listed. The AI preset uses the user-agent tokens those companies publish; Google-Extended
		and Applebot-Extended only control use for AI training and don’t affect search. Most crawlers ignore
		<code>Crawl-delay</code>, Google included.
	</p>
</div>

<style>
	.toolbar {
		align-items: center;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.groups,
	.side {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.side {
		position: sticky;
		top: calc(var(--bar-h) + 20px);
	}
	h2 {
		margin: 0;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	.area {
		height: auto;
		padding-top: 10px;
		padding-bottom: 10px;
		resize: vertical;
		line-height: 1.6;
	}
	.num {
		width: 140px;
	}
	.add {
		align-self: flex-start;
	}
	.verdict {
		margin: 18px 0 0;
		font-size: 14.5px;
		color: var(--muted);
	}
	.verdict strong {
		margin-right: 6px;
		color: var(--text);
	}
	.verdict.blocked strong {
		color: var(--danger);
	}
	code {
		font-family: var(--font-mono);
		font-size: 13px;
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.side {
			position: static;
		}
	}
	@media (max-width: 640px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
