<script lang="ts">
	import Dropdown from '#lib/components/Dropdown.svelte';
	import { onMount } from 'svelte';
	import jsQR from 'jsqr';
	import { encode } from 'uqr';
	import CanvasWorkspace from '#lib/components/CanvasWorkspace.svelte';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import { canvasFile } from '#lib/image/sample.js';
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
	let fileName = $state('');

	async function readImage(file: File | undefined) {
		if (!file) return;
		error = '';
		if (!file.type.startsWith('image/')) {
			error = `“${file.name}” isn’t an image.`;
			return;
		}
		source = 'image';
		if (preview) URL.revokeObjectURL(preview);
		preview = URL.createObjectURL(file);
		fileName = file.name;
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
	}

	// A code for a made-up link, drawn the way a screenshot of one would look.
	async function sample() {
		const qr = encode('https://example.com/menu?table=12', { ecc: 'M', border: 4 });
		const m = 12;
		const c = document.createElement('canvas');
		c.width = c.height = qr.size * m;
		const x = c.getContext('2d')!;
		x.fillStyle = '#ffffff';
		x.fillRect(0, 0, c.width, c.height);
		x.fillStyle = '#111111';
		qr.data.forEach((row, r) => row.forEach((on, col) => on && x.fillRect(col * m, r * m, m, m)));
		readImage(await canvasFile(c, 'qr-sample.png'));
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

	const loaded = $derived(source === 'camera' || !!preview);

	let stageWidth = $state(0);
	let stageHeight = $state(0);
</script>

<CanvasWorkspace
	id="qrr"
	name="QR code reader"
	accept="image/*"
	{loaded}
	{error}
	optionsAlways
	onfiles={(files) => readImage(files[0])}
	onsample={sample}
	openTitle="Open an image with a QR code (Ctrl+O)"
	emptyTitle="Choose an image with a QR code, drop it here, or paste a screenshot"
	emptyHint="PNG, JPEG, WebP… Read in this tab and never uploaded. Or switch to Camera."
	sideWidth={380}
	bind:stageWidth
	bind:stageHeight
>
	{#snippet actions()}
		{#if source === 'camera'}
			{#if running}
				<button type="button" class="ws-mb" onclick={stop}>Stop camera</button>
			{:else}
				<button type="button" class="ws-mb" onclick={start}>Start camera</button>
			{/if}
		{/if}
	{/snippet}

	{#snippet options()}
		{#if source === 'camera'}
			{#if cameras.length > 1}
				<Dropdown label="Camera" bind:value={cameraId} onchange={() => start()} options={cameras.map((c, i) => ({ value: c.deviceId, label: c.label || `Camera ${i + 1}` }))} />
			{/if}
			<label class="switch"><input type="checkbox" bind:checked={keepScanning} /> Keep scanning</label>
		{/if}
		<Segmented
			label="Source"
			size="sm"
			bind:value={source}
			options={[
				{ value: 'image', label: 'Image' },
				{ value: 'camera', label: 'Camera' }
			]}
		/>
	{/snippet}

	{#snippet stage()}
		{#if source === 'image'}
			<img class="photo" src={preview} alt="What you opened, for checking" style:max-width="{stageWidth}px" style:max-height="{stageHeight}px" />
		{:else}
			<div class="cam" style:max-width="{stageWidth}px" style:max-height="{stageHeight}px">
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
		{/if}
	{/snippet}

	{#snippet side()}
		<section class="side-section" aria-labelledby="qrr-result" aria-live="polite">
			<div class="sec-head">
				<h2 id="qrr-result">Result</h2>
				{#if result}<CopyButton value={result.text} label="Copy" compact />{/if}
			</div>
			{#if result && parsed}
				<p class="kind">{parsed.kind}<span> · QR version {result.version}</span></p>
				<pre class="raw">{result.text}</pre>
				{#if parsed.fields.length}
					<dl>
						{#each parsed.fields as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}
					</dl>
				{/if}
				{#if 'href' in parsed && parsed.href}
					<div class="link">
						<a class="btn" href={parsed.href} target="_blank" rel="noopener noreferrer">Open link ↗</a>
						<p>Check the address first: QR codes are a common way to hide a phishing link.</p>
					</div>
				{/if}
				{#if 'secret' in parsed && parsed.secret}
					<p class="warn">This holds a two-factor secret. Don’t share it or a screenshot of it.</p>
				{/if}
			{:else}
				<p class="help">{source === 'camera' ? (running ? 'Point the camera at a QR code.' : 'Start the camera, then point it at a QR code.') : 'Nothing read yet.'}</p>
			{/if}
		</section>
	{/snippet}

	{#snippet status()}
		{#if source === 'camera'}
			<span class="ws-file">Camera</span>
			<span class="ws-counts"><span>{running ? 'Scanning…' : 'Stopped'}</span></span>
		{:else if fileName}
			<span class="ws-file">{fileName}</span>
		{:else}
			<span>No image open</span>
		{/if}
		{#if result}<span class="ws-note ok">Found: {parsed?.kind}</span>{/if}
	{/snippet}

	{#snippet notes()}
	<p>
		Decoding uses <a href="https://github.com/cozmo/jsQR" rel="noreferrer">jsQR</a> in this tab. Neither the image nor
		the camera feed leaves the device. Each image is tried at a few sizes and in both light-on-dark and dark-on-light, so
		inverted codes and large photos usually work.
	</p>
	<p>
		Nothing is opened automatically, even links. A QR code can say anything, so read the address before you follow it.
		Only QR codes are read here, not barcodes.
	</p>
	{/snippet}
</CanvasWorkspace>

<style>
	.photo {
		display: block;
		object-fit: contain;
		box-shadow: 0 8px 30px -12px rgb(0 0 0 / 0.35);
	}
	.cam {
		position: relative;
		width: 720px;
		aspect-ratio: 4 / 3;
		background: #111;
		border-radius: var(--radius-lg);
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
	.sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 24px;
	}
	.sec-head h2 {
		margin: 0;
		font-size: 12.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.kind {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
	}
	.kind span {
		font-weight: 400;
		color: var(--faint);
	}
	.raw {
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
		box-shadow: inset 0 0 0 1px var(--line);
		font-family: var(--font-mono);
		font-size: 13px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 260px;
		overflow-y: auto;
	}
	dl {
		display: grid;
		grid-template-columns: 84px minmax(0, 1fr);
		gap: 8px 12px;
		margin: 0;
		font-size: 13px;
	}
	dt {
		color: var(--faint);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.link {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}
	.link p,
	.help {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--faint);
	}
	.warn {
		margin: 0;
		font-size: 13px;
		color: var(--danger);
	}
	.ok {
		color: var(--success);
	}
	.switch {
		font-size: 13.5px;
	}
</style>
