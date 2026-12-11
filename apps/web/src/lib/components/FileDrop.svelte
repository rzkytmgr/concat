<script lang="ts" module>
	export interface PickedFile {
		file: File;
		path: string;
	}

	type Entry = FileSystemEntry & { isFile: boolean; isDirectory: boolean; fullPath: string };

	function readAll(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
		return new Promise((ok, fail) => {
			const out: FileSystemEntry[] = [];
			const step = () =>
				reader.readEntries((batch) => {
					if (!batch.length) return ok(out);
					out.push(...batch);
					step();
				}, fail);
			step();
		});
	}

	async function walk(entry: Entry, into: PickedFile[]) {
		if (entry.isFile) {
			const file = await new Promise<File>((ok, fail) => (entry as unknown as FileSystemFileEntry).file(ok, fail));
			into.push({ file, path: entry.fullPath.replace(/^\//, '') });
		} else if (entry.isDirectory) {
			for (const child of await readAll((entry as unknown as FileSystemDirectoryEntry).createReader())) await walk(child as Entry, into);
		}
	}

	export async function filesFromDrop(dt: DataTransfer): Promise<PickedFile[]> {
		const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.() as Entry | null).filter((e): e is Entry => !!e);
		if (!entries.length) return [...dt.files].map((file) => ({ file, path: file.name }));
		const out: PickedFile[] = [];
		for (const e of entries) await walk(e, out);
		return out;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';

	let {
		onfiles,
		multiple = false,
		folders = false,
		accept,
		title,
		hint,
		compact = false
	}: {
		onfiles: (files: PickedFile[]) => void;
		multiple?: boolean;
		folders?: boolean;
		accept?: string;
		title: string;
		hint?: string;
		compact?: boolean;
	} = $props();

	let input: HTMLInputElement | undefined = $state();
	let folderInput: HTMLInputElement | undefined = $state();
	let dragging = $state(false);

	const deliver = (files: PickedFile[]) => {
		if (files.length) onfiles(multiple ? files : files.slice(0, 1));
	};

	onMount(() => {
		const onpaste = (e: ClipboardEvent) => {
			const t = e.target as HTMLElement | null;
			if (t?.closest('input, textarea, [contenteditable]')) return;
			const files = [...(e.clipboardData?.files ?? [])];
			if (files.length) {
				e.preventDefault();
				deliver(files.map((file) => ({ file, path: file.name })));
			}
		};
		window.addEventListener('paste', onpaste);
		return () => window.removeEventListener('paste', onpaste);
	});
</script>

<div class="wrap" class:compact>
	<button
		type="button"
		class="drop"
		class:compact
		class:dragging
		onclick={() => input?.click()}
		ondragover={(e) => (e.preventDefault(), (dragging = true))}
		ondragleave={() => (dragging = false)}
		ondrop={async (e) => {
			e.preventDefault();
			dragging = false;
			if (e.dataTransfer) deliver(folders ? await filesFromDrop(e.dataTransfer) : [...e.dataTransfer.files].map((file) => ({ file, path: file.name })));
		}}
	>
		<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M3.5 13v3h13v-3" /></svg>
		<strong>{title}</strong>
		{#if hint && !compact}<span>{hint}</span>{/if}
	</button>
	{#if folders}
		<button type="button" class="btn quiet folder" onclick={() => folderInput?.click()}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5v8h12v-6.5H7.5L6 4.5z" /></svg>
			Choose a folder
		</button>
	{/if}
</div>
<input
	bind:this={input}
	type="file"
	{accept}
	{multiple}
	hidden
	onchange={(e) => {
		const files = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = '';
		deliver(files.map((file) => ({ file, path: file.name })));
	}}
/>
{#if folders}
	<input
		bind:this={folderInput}
		type="file"
		webkitdirectory
		hidden
		onchange={(e) => {
			const files = [...(e.currentTarget.files ?? [])];
			e.currentTarget.value = '';
			deliver(files.map((file) => ({ file, path: file.webkitRelativePath || file.name })));
		}}
	/>
{/if}

<style>
	.wrap {
		position: relative;
	}
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: 220px;
		padding: 28px;
		border: 1.5px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--card);
		font: inherit;
		color: var(--muted);
		text-align: center;
		cursor: pointer;
	}
	.drop.compact {
		min-height: 0;
		padding: 18px;
		flex-direction: row;
	}
	.drop:hover,
	.drop.dragging {
		background: var(--well);
	}
	.drop.dragging {
		border-color: var(--accent);
	}
	.drop svg {
		width: 30px;
		height: 30px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.compact .drop svg {
		width: 20px;
		height: 20px;
	}
	strong {
		color: var(--text);
		font-weight: 600;
	}
	span {
		max-width: 440px;
		font-size: 13.5px;
	}
	.folder {
		position: absolute;
		right: 12px;
		bottom: 12px;
		gap: 7px;
	}
	.compact .folder {
		top: 50%;
		bottom: auto;
		translate: 0 -50%;
	}
	.folder svg {
		width: 15px;
		height: 15px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linejoin: round;
	}
	@media (max-width: 640px) {
		.folder {
			position: static;
			margin-top: 8px;
			translate: none;
		}
	}
</style>
