<script lang="ts">
    import type { Snippet } from "svelte";
    import { download } from "#lib/download.js";
    import CopyButton from "./CopyButton.svelte";
    import CodeView from "./CodeView.svelte";
    import type { CodeLang } from "#lib/highlight.js";

    let {
        id,
        title,
        value,
        filename,
        mime = "text/plain;charset=utf-8",
        hint,
        error = "",
        rows = 14,
        placeholder = "Nothing to show yet",
        actions,
        lang,
    }: {
        id: string;
        title: string;
        value: string;
        filename?: string;
        mime?: string;
        hint?: string;
        error?: string;
        rows?: number;
        placeholder?: string;
        actions?: Snippet;
        lang?: CodeLang;
    } = $props();
</script>

<section class="card">
    <div class="card-head">
        {#if lang}
            <h2 class="card-title" id="{id}-label">{title}</h2>
        {:else}
            <label class="card-title" for={id}>{title}</label>
        {/if}
        {#if hint}<span class="hint">{hint}</span>{/if}
        <div class="card-actions">
            {@render actions?.()}
            {#if filename}
                <button
                    type="button"
                    class="btn quiet"
                    disabled={!value || !!error}
                    onclick={() => download(filename, value, mime)}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />
                    </svg>
                    Download
                </button>
            {/if}
            <CopyButton value={error ? "" : value} label="Copy {title}" />
        </div>
    </div>
    {#if error}
        <p class="notice is-error" role="alert">
            <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" />
            </svg>
            {error}
        </p>
    {:else if lang}
        <CodeView {id} {lang} {value} {rows} {placeholder} labelledby="{id}-label" />
    {:else}
        <textarea
            {id}
            class="editor is-data"
            {value}
            readonly
            spellcheck="false"
            {placeholder}
            style:--rows={rows}></textarea>
    {/if}
</section>

<style>
    .editor {
        min-height: calc(var(--rows) * 1.7em + 40px);
    }
</style>
