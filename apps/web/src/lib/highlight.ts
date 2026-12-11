import hljs from 'highlight.js/lib/core';
import type { HLJSApi, Language } from 'highlight.js';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import sql from 'highlight.js/lib/languages/sql';
import markdown from 'highlight.js/lib/languages/markdown';
import apache from 'highlight.js/lib/languages/apache';
import yaml from 'highlight.js/lib/languages/yaml';
import diff from 'highlight.js/lib/languages/diff';
import javascript from 'highlight.js/lib/languages/javascript';

export type CodeLang = 'javascript' | 'json' | 'yaml' | 'xml' | 'diff' | 'html' | 'css' | 'sql' | 'markdown' | 'apache' | 'robots' | 'gitignore' | 'plain';

function robots(h: HLJSApi): Language {
	return {
		name: 'robots.txt',
		case_insensitive: true,
		contains: [
			h.HASH_COMMENT_MODE,
			{ scope: 'attribute', begin: /^[ \t]*[A-Za-z][A-Za-z-]*(?=[ \t]*:)/ },
			{ scope: 'link', begin: /https?:\/\/[^\s#]+/ },
			{ scope: 'symbol', begin: /[*$]/ },
			{ scope: 'string', begin: /\/[^\s#*$]*/ }
		]
	};
}

function gitignore(h: HLJSApi): Language {
	return {
		name: '.gitignore',
		contains: [
			h.COMMENT(/^[ \t]*#/, /$/),
			{ scope: 'keyword', begin: /^!/ },
			{ scope: 'symbol', begin: /\*\*|\*|\?|\[[^\]\n]*\]/ },
			{ scope: 'title', begin: /\/(?=[ \t]*$)/ }
		]
	};
}

hljs.registerLanguage('json', json);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('diff', diff);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('css', css);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('markdown', (h) => {
	const md = markdown(h);
	md.contains = [...(md.contains ?? []), { scope: 'symbol', begin: /:?-{3,}:?/ }, { scope: 'punctuation', begin: /\|/ }];
	return md;
});
hljs.registerLanguage('apache', apache);
hljs.registerLanguage('robots', robots);
hljs.registerLanguage('gitignore', gitignore);

const LIMIT = 300_000;

export function escapeHtml(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function hasLang(name: string): name is CodeLang {
	return !!hljs.getLanguage(name);
}

export function highlight(code: string, lang: CodeLang): string {
	if (lang === 'plain' || code.length > LIMIT) return escapeHtml(code);
	try {
		return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
	} catch {
		return escapeHtml(code);
	}
}
