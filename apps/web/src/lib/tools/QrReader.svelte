<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { onMount } from 'svelte';
	import jsQR from 'jsqr';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';

	type Source = 'camera' | 'image';

	let source = $state<Source>('image');
	let result = $state<{ text: string; version: number; at: number } | null>(null);
	let error = $state('');

	const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

	function decode(img: CanvasImageSource, w: number, h: number, tries = [1600, 800, 400]) {
		if (!canvas) return null;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		for (const max of tries) {
			const scale = Math.min(1, max / Math.max(w, h));
			canvas.width = Math.max(1, Math.round(w * scale));
			canvas.height = Math.max(1, Math.round(h * scale));
			ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
			const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
			const code = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
			if (code) return code;
		}
		return null;
	}

	let preview = $state('');
	let dragging = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();

	async function readImage(file: File | undefined) {
		if (!file) return;
		error = '';
		if (!file.type.startsWith('image/')) {
			error = `“${file.name}” isn’t an image.`;
			return;
		}
		if (preview) URL.revokeObjectURL(preview);
		preview = URL.createObjectURL(file);
		try {
			const bmp = await createImageBitmap(file);
			const code = decode(bmp, bmp.width, bmp.height);
			bmp.close();
			if (code) result = { text: code.data, version: code.version, at: Date.now() };
			else {
				result = null;
				error = 'No QR code found in this image. Try a sharper, closer or better-lit picture.';
			}
		} catch {
			error = 'This browser couldn’t open that image.';
		}
		if (fileInput) fileInput.value = '';
	}

	function onpaste(e: ClipboardEvent) {
		const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
		if (file) {
			e.preventDefault();
			source = 'image';
			readImage(file);
		}
	}

	let video: HTMLVideoElement | undefined = $state();
	let stream: MediaStream | null = null;
	let running = $state(false);
	let cameras = $state<MediaDeviceInfo[]>([]);
	let cameraId = $state('');
	let keepScanning = $state(false);
	let frame = 0;
	let last = 0;

	async function start() {
		error = '';
		if (!navigator.mediaDevices?.getUserMedia) {
			error = 'This browser can’t use a camera here. Camera access needs HTTPS and a browser that supports it.';
			return;
		}
		stop();
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' },
				audio: false
			});
			if (!video) return stop();
			video.srcObject = stream;
			await video.play();
			running = true;
			cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
			cameraId = stream.getVideoTracks()[0]?.getSettings().deviceId ?? cameraId;
			frame = requestAnimationFrame(scan);
		} catch (e) {
			const name = (e as DOMException).name;
			error =
				name === 'NotAllowedError'
					? 'Camera permission was refused. Allow it in the address bar, or upload a photo instead.'
					: name === 'NotFoundError'
						? 'No camera found on this device.'
						: 'Couldn’t start the camera. It may be in use by another app.';
			stop();
		}
	}

	function scan(t: number) {
		if (!running || !video) return;
		if (t - last > 160 && video.readyState >= 2) {
			last = t;
			const code = decode(video, video.videoWidth, video.videoHeight, [800]);
			if (code && code.data !== result?.text) {
				result = { text: code.data, version: code.version, at: Date.now() };
				navigator.vibrate?.(60);
				if (!keepScanning) return stop();
			}
		}
		frame = requestAnimationFrame(scan);
	}

	function stop() {
		cancelAnimationFrame(frame);
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		running = false;
		if (video) video.srcObject = null;
	}

	$effect(() => {
		if (source !== 'camera') stop();
	});
	onMount(() => () => {
		stop();
		if (preview) URL.revokeObjectURL(preview);
	});

	const parsed = $derived.by(() => {
		const t = result?.text ?? '';
		if (/^https?:\/\//i.test(t)) {
			try {
				const u = new URL(t);
				return { kind: 'Link', fields: [['Host', u.host]], href: u.href };
			} catch {
			}
		}
		if (/^WIFI:/i.test(t)) {
			const field = (k: string) => new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`, 'i').exec(t)?.[1].replace(/\\(.)/g, '$1') ?? '';
			return {
				kind: 'Wi-Fi network',
				fields: [
					['Network', field('S')],
					['Password', field('P')],
					['Security', field('T') || 'None'],
					['Hidden', /[:;]H:true/i.test(t) ? 'Yes' : 'No']
				]
			};
		}
		if (/^mailto:/i.test(t)) return { kind: 'E-mail', fields: [['To', decodeURIComponent(t.slice(7).split('?')[0])]] };
		if (/^tel:/i.test(t)) return { kind: 'Phone number', fields: [['Number', t.slice(4)]] };
		if (/^SMSTO:/i.test(t)) {
			const [, num, ...msg] = t.split(':');
			return { kind: 'Text message', fields: [['To', num], ['Message', msg.join(':')]] };
		}
		if (/^BEGIN:VCARD/i.test(t)) return { kind: 'Contact card (vCard)', fields: [] };
		if (/^otpauth:\/\//i.test(t)) return { kind: 'Two-factor setup (OTP)', fields: [], secret: true };
		return t ? { kind: 'Text', fields: [] } : null;
	});
</script>

<svelte:window {onpaste} />

<div class="toolbar">
	<Segmented
		label="Source"
		bind:value={source}
		options={[
			{ value: 'image', label: 'Upload or paste' },
			{ value: 'camera', label: 'Camera' }
		]}
	/>
</div>

<div class="layout">
	<section class="card" aria-label="Input">
		{#if source === 'image'}
			<button
				type="button"
				class="drop"
				class:dragging
				onclick={() => fileInput?.click()}
				ondragover={(e) => (e.preventDefault(), (dragging = true))}
				ondragleave={() => (dragging = false)}
				ondrop={(e) => (e.preventDefault(), (dragging = false), readImage(e.dataTransfer?.files[0]))}
			>
				{#if preview}
					<img src={preview} alt="What you uploaded, for checking" />
				{:else}
					<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M3.5 13v3h13v-3" /></svg>
					<strong>Choose an image, drop one here, or paste</strong>
					<span>PNG, JPEG, WebP, a screenshot… <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>V</kbd> works anywhere on the page.</span>
				{/if}
			</button>
			<input bind:this={fileInput} type="file" accept="image/*" hidden onchange={(e) => readImage(e.currentTarget.files?.[0])} />
			{#if preview}
				<div class="under"><button type="button" class="btn" onclick={() => fileInput?.click()}>Choose another image</button></div>
			{/if}
		{:else}
			<div class="cam">
				<!-- svelte-ignore a11y_media_has_caption -->
				<video bind:this={video} playsinline muted class:on={running}></video>
				{#if running}
					<div class="frame" aria-hidden="true"></div>
				{:else}
					<div class="cam-off">
						<p>The camera starts only when you ask. Video stays on this device; frames are read here and never sent.</p>
						<button type="button" class="btn primary" onclick={start}>Start camera</button>
					</div>
				{/if}
			</div>
			<div class="under">
				{#if running}<button type="button" class="btn" onclick={stop}>Stop</button>{/if}
				{#if cameras.length > 1}
					<Dropdown
						label="Camera"
						align="start"
						bind:value={cameraId}
						onchange={() => start()}
						options={cameras.map((c, i) => ({ value: c.deviceId, label: c.label || `Camera ${i + 1}` }))}
					/>
				{/if}
				<label class="switch"><input type="checkbox" bind:checked={keepScanning} /> Keep scanning after a code is found</label>
			</div>
		{/if}
	</section>

	<section class="card" aria-labelledby="qrr-result" aria-live="polite">
		<div class="card-head">
			<h2 class="card-title" id="qrr-result">Result</h2>
			{#if parsed}<span class="hint">{parsed.kind}{result ? `, QR version ${result.version}` : ''}</span>{/if}
			<div class="card-actions"><CopyButton value={result?.text ?? ''} label="Copy result" /></div>
		</div>
		<div class="card-body">
			{#if error}
				<p class="notice is-error" role="alert">{error}</p>
			{/if}
			{#if result && parsed}
				<pre class="raw">{result.text}</pre>
				{#if parsed.fields.length}
					<dl>
						{#each parsed.fields as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
					</dl>
				{/if}
				{#if 'href' in parsed && parsed.href}
					<p class="link">
						<a class="btn" href={parsed.href} target="_blank" rel="noopener noreferrer">Open link</a>
						<span>Check the address first: QR codes are a common way to hide a phishing link.</span>
					</p>
				{/if}
				{#if 'secret' in parsed && parsed.secret}
					<p class="link"><span>This holds a two-factor secret. Don’t share it or a screenshot of it.</span></p>
				{/if}
			{:else if !error}
				<p class="empty">Nothing read yet.</p>
			{/if}
		</div>
	</section>
</div>

<div class="notes">
	<p>
		Decoding uses <a href="https://github.com/cozmo/jsQR" rel="noreferrer">jsQR</a> in this tab. Neither the image nor
		the camera feed leaves the device. Each image is tried at a few sizes and in both light-on-dark and dark-on-light, so
		inverted codes and large photos usually work.
	</p>
	<p>
		Nothing is opened automatically, even links. A QR code can say anything, so read the address before you follow it.
		Only QR codes are read here, not barcodes.
	</p>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: 340px;
		padding: 24px;
		border: 0;
		background: none;
		font: inherit;
		color: var(--muted);
		text-align: center;
		cursor: pointer;
	}
	.drop:hover,
	.drop.dragging {
		background: var(--well);
	}
	.drop.dragging {
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	.drop svg {
		width: 36px;
		height: 36px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.drop strong {
		color: var(--text);
		font-weight: 600;
	}
	.drop span {
		font-size: 13.5px;
		max-width: 340px;
	}
	.drop img {
		max-width: 100%;
		max-height: 420px;
		border-radius: var(--radius-sm);
		object-fit: contain;
	}
	.under {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding: 14px 20px;
		border-top: 1px solid var(--line);
	}
	.cam {
		position: relative;
		aspect-ratio: 4 / 3;
		background: #111;
		border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		overflow: hidden;
	}
	video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
	}
	video.on {
		opacity: 1;
	}
	.frame {
		position: absolute;
		inset: 18%;
		border: 2px solid rgb(255 255 255 / 0.85);
		border-radius: 14px;
		box-shadow: 0 0 0 999px rgb(0 0 0 / 0.25);
	}
	.cam-off {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: 24px;
		text-align: center;
		color: #d4d4d4;
		font-size: 14px;
	}
	.cam-off p {
		max-width: 320px;
		margin: 0;
	}
	h2 {
		margin: 0;
	}
	.raw {
		margin: 0;
		padding: 14px 16px;
		border-radius: var(--radius-sm);
		background: var(--well);
		box-shadow: inset 0 0 0 1px var(--line);
		font-family: var(--font-mono);
		font-size: 14px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 300px;
		overflow-y: auto;
	}
	dl {
		margin: 18px 0 0;
		display: grid;
		gap: 10px;
	}
	dl div {
		display: grid;
		grid-template-columns: 110px minmax(0, 1fr);
		gap: 12px;
	}
	dt {
		font-size: 13px;
		color: var(--faint);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.link {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		margin: 18px 0 0;
		font-size: 13.5px;
		color: var(--muted);
	}
	.empty {
		margin: 30px 0;
		text-align: center;
		color: var(--faint);
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
