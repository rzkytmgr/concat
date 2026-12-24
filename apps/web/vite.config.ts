import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const siteUrl = (process.env.SITE_URL || 'https://rzkytmgr.github.io/concat').replace(/\/+$/, '');
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION ?? '';
const appVersion: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;
const repoUrl = (process.env.REPO_URL || 'https://github.com/rzkytmgr/concat').replace(/\/+$/, '');

export default defineConfig({
	define: { __SITE_URL__: JSON.stringify(siteUrl), __GOOGLE_VERIFICATION__: JSON.stringify(googleVerification), __REPO_URL__: JSON.stringify(repoUrl), __APP_VERSION__: JSON.stringify(appVersion) },
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ fallback: '404.html' }),
			paths: { base: (process.env.BASE_PATH ?? '') as '' | `/${string}` }
		})
	],
	optimizeDeps: {
		exclude: ['@jsquash/jpeg', '@jsquash/png', '@jsquash/webp', '@jsquash/avif', '@jsquash/oxipng', '@jsquash/resize'],
		include: ['libheif-js/libheif-wasm/libheif.js']
	},
	worker: { format: 'es' }
});
