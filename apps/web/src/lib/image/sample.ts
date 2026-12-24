// A drawn landscape (1600 × 1000) for the image editors' Sample button, so a tool can be
// tried without a file at hand. Drawn on a canvas, so nothing is fetched.
export function sampleCanvas(): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = 1600;
	c.height = 1000;
	const x = c.getContext('2d')!;
	const sky = x.createLinearGradient(0, 0, 0, 700);
	sky.addColorStop(0, '#9cc4e4');
	sky.addColorStop(1, '#f3d9b1');
	x.fillStyle = sky;
	x.fillRect(0, 0, 1600, 1000);
	x.fillStyle = '#f6b35c';
	x.beginPath();
	x.arc(1140, 380, 110, 0, Math.PI * 2);
	x.fill();
	const hill = (color: string, base: number, amp: number, phase: number) => {
		x.fillStyle = color;
		x.beginPath();
		x.moveTo(0, 1000);
		for (let px = 0; px <= 1600; px += 20) x.lineTo(px, base - Math.sin(px / 260 + phase) * amp - Math.sin(px / 90 + phase) * amp * 0.25);
		x.lineTo(1600, 1000);
		x.fill();
	};
	hill('#7a8fa6', 600, 90, 0.4);
	hill('#4f6b5a', 720, 70, 2.1);
	hill('#2f4a3c', 840, 50, 4.2);
	return c;
}

// A plain one-page letter (1000 × 1300) with a signature line, for Add a signature.
export function sampleDocumentCanvas(): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = 1000;
	c.height = 1300;
	const x = c.getContext('2d')!;
	x.fillStyle = '#fff';
	x.fillRect(0, 0, 1000, 1300);
	x.fillStyle = '#1d1d1f';
	x.font = '600 34px Georgia, serif';
	x.fillText('Service agreement', 90, 140);
	x.font = '19px Georgia, serif';
	x.fillStyle = '#555';
	x.fillText('Between Example Studio and the client named below', 90, 182);
	// Paragraphs as grey bars: it only needs to read as a page of text.
	x.fillStyle = '#d6d6d9';
	let y = 250;
	for (const lines of [5, 4, 6, 3]) {
		for (let i = 0; i < lines; i++) {
			const w = i === lines - 1 ? 380 + ((y * 7) % 260) : 820 - ((y * 13) % 60);
			x.fillRect(90, y, w, 12);
			y += 30;
		}
		y += 34;
	}
	x.strokeStyle = '#1d1d1f';
	x.lineWidth = 1.5;
	x.beginPath();
	x.moveTo(540, 1080);
	x.lineTo(910, 1080);
	x.stroke();
	x.fillStyle = '#555';
	x.font = '18px Georgia, serif';
	x.fillText('Signature', 540, 1110);
	x.fillText('Date: 25 December 2026', 90, 1110);
	return c;
}

/** A canvas as a PNG file, for tools that decode their input from a File. */
export async function canvasFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
	const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
	if (!blob) throw new Error('The browser couldn’t draw the sample image.');
	return new File([blob], name, { type: 'image/png' });
}

/** The landscape as a PNG file. */
export async function sampleFile(name = 'landscape.png'): Promise<File> {
	return canvasFile(sampleCanvas(), name);
}

/**
 * The landscape as a JPEG carrying typical camera EXIF, including a GPS position (a public
 * landmark), so the EXIF viewer has something to show and remove.
 */
export async function sampleExifJpeg(): Promise<File> {
	const [{ default: piexif }, { setExif }] = await Promise.all([import('piexifjs'), import('@concat/core')]);
	const blob = await new Promise<Blob | null>((ok) => sampleCanvas().toBlob(ok, 'image/jpeg', 0.85));
	if (!blob) throw new Error('The browser couldn’t draw the sample image.');
	const dms = (v: number): [number, number][] => {
		const d = Math.floor(v);
		const m = Math.floor((v - d) * 60);
		const sec = Math.round(((v - d) * 60 - m) * 60 * 100);
		return [[d, 1], [m, 1], [sec, 100]];
	};
	const tiff = piexif.dump({
		'0th': { [piexif.ImageIFD.Make]: 'Example', [piexif.ImageIFD.Model]: 'Camera X100', [piexif.ImageIFD.Software]: 'concat sample', [piexif.ImageIFD.Artist]: 'Jane Doe' },
		Exif: {
			[piexif.ExifIFD.DateTimeOriginal]: '2026:06:14 18:42:07',
			[piexif.ExifIFD.ExposureTime]: [1, 250],
			[piexif.ExifIFD.FNumber]: [28, 10],
			[piexif.ExifIFD.ISOSpeedRatings]: 200,
			[piexif.ExifIFD.FocalLength]: [35, 1]
		},
		// GPS tags by number: 1/2 latitude ref and value, 3/4 longitude ref and value.
		GPS: { 1: 'N', 2: dms(48.8584), 3: 'E', 4: dms(2.2945) }
	});
	const bytes = setExif(new Uint8Array(await blob.arrayBuffer()), Uint8Array.from(tiff.slice(6), (c) => c.charCodeAt(0)));
	return new File([bytes], 'photo.jpg', { type: 'image/jpeg' });
}
