<script lang="ts">
	import { format, type SqlLanguage, type KeywordCase } from 'sql-formatter';
	import Workspace from '#lib/components/Workspace.svelte';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	let language = $state<SqlLanguage>('sql');
	let keywordCase = $state<KeywordCase>('upper');
	let indent = $state<'2' | '4' | 'tab'>('2');
	let dense = $state(false);

	const DIALECTS: { value: SqlLanguage; label: string }[] = [
		{ value: 'sql', label: 'Standard SQL' },
		{ value: 'postgresql', label: 'PostgreSQL' },
		{ value: 'mysql', label: 'MySQL' },
		{ value: 'mariadb', label: 'MariaDB' },
		{ value: 'sqlite', label: 'SQLite' },
		{ value: 'tsql', label: 'SQL Server (T-SQL)' },
		{ value: 'plsql', label: 'Oracle PL/SQL' },
		{ value: 'bigquery', label: 'BigQuery' },
		{ value: 'snowflake', label: 'Snowflake' },
		{ value: 'redshift', label: 'Amazon Redshift' },
		{ value: 'spark', label: 'Spark SQL' },
		{ value: 'trino', label: 'Trino / Presto' },
		{ value: 'db2', label: 'IBM Db2' },
		{ value: 'hive', label: 'Hive' },
		{ value: 'n1ql', label: 'Couchbase N1QL' }
	];

	const SAMPLE =
		"select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and o.created_at >= '2026-01-01' group by u.id, u.name having count(o.id) > 2 order by orders desc limit 10; update users set last_seen = now() where id = 42;";

	const transform = (input: string) => {
		try {
			return format(input, {
				language,
				keywordCase,
				tabWidth: indent === '4' ? 4 : 2,
				useTabs: indent === 'tab',
				linesBetweenQueries: dense ? 1 : 2,
				denseOperators: false
			});
		} catch (e) {
			const msg = (e as Error).message.split('\n')[0].replace(/^Parse error:\s*/i, '');
			throw new Error(`Couldn’t read this as ${DIALECTS.find((d) => d.value === language)?.label}: ${msg}`);
		}
	};
</script>

<Workspace
	id="sql"
	name="SQL formatter"
	{transform}
	inputLang="sql"
	outputLang="sql"
	inputLabel="SQL"
	outputLabel="Formatted"
	accept=".sql,text/plain,application/sql"
	ext="sql"
	mime="application/sql"
	sample={SAMPLE}
	okLabel="Formatted"
	errorLabel="Could not format"
	placeholder="Paste SQL here, drop a .sql file, or press Ctrl+O to open one"
	outputPlaceholder="The formatted SQL appears here as you type"
>
	{#snippet options()}
		<span class="opt-label" aria-hidden="true">Dialect</span>
		<Dropdown label="Dialect" bind:value={language} options={DIALECTS} />
		<span class="opt-label" aria-hidden="true">Keywords</span>
		<Segmented
			label="Keywords"
			size="sm"
			bind:value={keywordCase}
			options={[
				{ value: 'upper', label: 'UPPER' },
				{ value: 'lower', label: 'lower' },
				{ value: 'preserve', label: 'As typed' }
			]}
		/>
		<span class="opt-label" aria-hidden="true">Indent</span>
		<Segmented
			label="Indent"
			size="sm"
			bind:value={indent}
			options={[
				{ value: '2', label: '2' },
				{ value: '4', label: '4' },
				{ value: 'tab', label: 'Tab' }
			]}
		/>
		<label class="switch" title="One blank line between queries instead of two"><input type="checkbox" bind:checked={dense} /> Compact</label>
	{/snippet}
	{#snippet notes()}
		<p>
			Formatting only changes whitespace and, if you ask, the case of keywords. Table names, strings and comments are left as
			they are. Pick the dialect you use: each one knows its own quoting (backticks in MySQL, brackets in SQL Server),
			parameters like <code>$1</code> or <code>@name</code>, and keywords that would be plain names elsewhere.
		</p>
		<p>
			The formatter reads the query without running it or checking it against a schema, so a query that formats cleanly can
			still fail on the database. If a query won’t format, the message points to where the parser got stuck; often it’s a
			dialect-specific keyword and switching the dialect fixes it.
		</p>
	{/snippet}
</Workspace>
