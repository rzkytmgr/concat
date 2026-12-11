import { getTool } from '@concat/core';
import { loadJson, saveJson } from './storage.js';

const RECENT_MAX = 8;
const isSlugList = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');

class ToolPrefs {
	favorites = $state<string[]>([]);
	recent = $state<string[]>([]);
	#loaded = false;

	load() {
		if (this.#loaded) return;
		this.#loaded = true;
		this.favorites = loadJson('favorite-tools', [], isSlugList).filter((s) => getTool(s));
		this.recent = loadJson('recent-tools', [], isSlugList).filter((s) => getTool(s));
	}

	isFavorite(slug: string) {
		return this.favorites.includes(slug);
	}

	toggleFavorite(slug: string) {
		this.load();
		this.favorites = this.isFavorite(slug) ? this.favorites.filter((s) => s !== slug) : [...this.favorites, slug];
		saveJson('favorite-tools', this.favorites);
	}

	visit(slug: string) {
		this.load();
		this.recent = [slug, ...this.recent.filter((s) => s !== slug)].slice(0, RECENT_MAX);
		saveJson('recent-tools', this.recent);
	}

	clearRecent() {
		this.recent = [];
		saveJson('recent-tools', []);
	}
}

export const prefs = new ToolPrefs();
