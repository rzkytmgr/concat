<script lang="ts">
	import { aiCrawlers, robotsCheck, robotsTxt, type RobotsGroup } from '@concat/core';
	import GeneratorWorkspace from '#lib/components/GeneratorWorkspace.svelte';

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

	const rules = $derived(opts.groups.reduce((n, g) => n + g.disallow.filter(Boolean).length + g.allow.length, 0));
	const summary = $derived(
		`${groups.length} ${groups.length === 1 ? 'group' : 'groups'} · ${rules} ${rules === 1 ? 'rule' : 'rules'}` +
			(opts.sitemaps.length ? ` · ${opts.sitemaps.length} ${opts.sitemaps.length === 1 ? 'sitemap' : 'sitemaps'}` : '')
	);
</script>

<GeneratorWorkspace
	id="robots"
	name="robots.txt generator"
	{output}
	lang="robots"
	fileName="robots.txt"
	outputLabel="File"
	okLabel={summary}
	sideWidth={380}
	sideLabel="Groups and sitemaps"
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Start from</span>
		<button type="button" class="ws-mb" onclick={() => preset('open')} title="One group that lets every crawler in">Allow all</button>
		<button type="button" class="ws-mb" onclick={() => preset('closed')} title="One group that keeps every crawler out">Block all</button>
		<button type="button" class="ws-mb" onclick={() => preset('ai')} title="Add a group that blocks the published AI crawler tokens">Block AI crawlers</button>
		<span class="ws-sep" aria-hidden="true"></span>
	{/snippet}

	{#snippet side()}
		{#each groups as g, i (i)}
			<section class="side-section" aria-labelledby="r-g-{i}">
				<div class="sec-head">
					<h2 id="r-g-{i}">Group {i + 1}</h2>
					<button type="button" class="ws-link" onclick={() => groups.splice(i, 1)} disabled={groups.length === 1}>Remove</button>
				</div>
				<label class="side-field">
					<span>User agents</span>
					<textarea id="r-ua-{i}" class="ws-input area" rows="2" bind:value={g.agents} spellcheck="false"></textarea>
					<small><code>*</code> means every crawler. One per line.</small>
				</label>
				<div class="two">
					<label class="side-field">
						<span>Disallow</span>
						<textarea id="r-dis-{i}" class="ws-input area" rows="4" bind:value={g.disallow} spellcheck="false" placeholder="/private/"></textarea>
					</label>
					<label class="side-field">
						<span>Allow</span>
						<textarea id="r-allow-{i}" class="ws-input area" rows="4" bind:value={g.allow} spellcheck="false" placeholder="/private/press/"></textarea>
					</label>
				</div>
				<label class="side-field inline">
					<span>Crawl-delay (s)</span>
					<input id="r-delay-{i}" class="ws-input num" type="number" min="0" bind:value={g.delay} placeholder="None" />
				</label>
			</section>
		{/each}
		<div class="add-row">
			<button type="button" class="btn add" onclick={() => groups.push({ agents: '', disallow: '', allow: '', delay: '' })}>Add a group</button>
		</div>
		<section class="side-section" aria-labelledby="r-maps-h">
			<h2 id="r-maps-h">Sitemaps</h2>
			<label class="side-field">
				<span>Full URLs, one per line</span>
				<textarea id="r-maps" class="ws-input area" rows="2" bind:value={sitemaps} spellcheck="false"></textarea>
			</label>
		</section>
	{/snippet}

	{#snippet outputFoot()}
		<div class="test" role="group" aria-labelledby="r-test">
			<span class="test-title" id="r-test">Test a URL</span>
			<label class="tf">
				<span>Crawler</span>
				<input id="r-t-ua" class="ws-input" bind:value={testAgent} spellcheck="false" />
			</label>
			<label class="tf grow">
				<span>Path</span>
				<input id="r-t-path" class="ws-input" bind:value={testPath} spellcheck="false" />
			</label>
			{#if verdict}
				<p class="verdict" class:blocked={!verdict.allowed} aria-live="polite">
					<strong>{verdict.allowed ? 'Allowed' : 'Blocked'}</strong>
					{#if verdict.rule}by <code>{verdict.rule}</code> in <code>{shortGroup(verdict.group)}</code>{:else}no rule matches{/if}
				</p>
			{/if}
		</div>
	{/snippet}

	{#snippet notes()}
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
	{/snippet}
</GeneratorWorkspace>

<style>
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 13px;
	}
	.sec-head h2 {
		margin: 0;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.side-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		font-size: 12.5px;
		color: var(--muted);
	}
	.side-field small {
		font-size: 12px;
		color: var(--faint);
	}
	.side-field.inline {
		flex-direction: row;
		align-items: center;
		gap: 10px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	.area {
		height: auto;
		padding: 7px 8px;
		line-height: 1.5;
		resize: vertical;
	}
	.num {
		width: 96px;
	}
	.add-row {
		padding: 14px 20px;
		border-bottom: 1px solid var(--line);
	}
	/* The tester under the file: crawler, path, verdict on one line. */
	.test {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		padding: 10px 20px;
		font-size: 13px;
	}
	.test-title {
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.tf {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--muted);
	}
	.tf input {
		width: 140px;
	}
	.tf.grow input {
		width: 220px;
	}
	.verdict {
		margin: 0;
		color: var(--muted);
	}
	.verdict strong {
		margin-right: 4px;
		color: #30a46c;
	}
	.verdict.blocked strong {
		color: var(--danger);
	}
	code {
		font-family: var(--font-mono);
		font-size: 12.5px;
	}
</style>
