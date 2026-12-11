<script lang="ts">
	import { format, type SqlLanguage, type KeywordCase } from 'sql-formatter';
	import TextTransform from '#lib/components/TextTransform.svelte';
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

<TextTransform
	id="sql"
	{transform}
	inputLabel="SQL"
	outputLabel="Formatted"
	monoOutput
	inputLang="sql"
	outputLang="sql"
	placeholder={"select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true group by u.id, u.name order by orders desc limit 10;"}
>
	{#snippet options()}
		<div class="fields">
			<div class="field">
				<label class="field-label" for="sql-dialect">Dialect</label>
				<Dropdown id="sql-dialect" label="Dialect" variant="field" bind:value={language} options={DIALECTS} />
			</div>
			<div class="field">
				<span class="field-label">Keywords</span>
				<Segmented
					label="Keywords"
					bind:value={keywordCase}
					options={[
						{ value: 'upper', label: 'UPPER' },
						{ value: 'lower', label: 'lower' },
						{ value: 'preserve', label: 'As typed' }
					]}
				/>
			</div>
			<div class="field">
				<span class="field-label">Indent</span>
				<Segmented
					label="Indent"
					bind:value={indent}
					options={[
						{ value: '2', label: '2 spaces' },
						{ value: '4', label: '4 spaces' },
						{ value: 'tab', label: 'Tab' }
					]}
				/>
			</div>
			<label class="switch dense"><input type="checkbox" bind:checked={dense} /> One blank line between queries</label>
		</div>
	{/snippet}
	{#snippet footer()}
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
</TextTransform>

<style>
	.fields {
		align-items: flex-end;
	}
	.dense {
		padding-bottom: 8px;
	}
</style>
