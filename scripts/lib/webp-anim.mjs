/**
 * Animated WebP container, built from still WebP frames. Chromium's canvas
 * encodes the stills (no image dependency); this only wraps them in the
 * RIFF structure an animation needs: a VP8X header with the animation flag,
 * an ANIM chunk (background, loop count) and one ANMF chunk per frame.
 */

function chunk(fourcc, payload) {
	const pad = payload.length % 2;
	const out = Buffer.alloc(8 + payload.length + pad);
	out.write(fourcc, 0, "ascii");
	out.writeUInt32LE(payload.length, 4);
	payload.copy(out, 8);
	return out;
}

function uint24(buf, offset, value) {
	buf.writeUIntLE(value, offset, 3);
}

/**
 * The image chunks of a still WebP (VP8, VP8L, and ALPH when present),
 * without the RIFF header and without a VP8X header.
 *
 * @param {Buffer} webp
 * @returns {{ data: Buffer, alpha: boolean }}
 */
export function frameChunks(webp) {
	if (webp.toString("ascii", 0, 4) !== "RIFF" || webp.toString("ascii", 8, 12) !== "WEBP") {
		throw new Error("not a WebP file");
	}
	const parts = [];
	let alpha = false;
	for (let o = 12; o + 8 <= webp.length; ) {
		const fourcc = webp.toString("ascii", o, o + 4);
		const size = webp.readUInt32LE(o + 4);
		const end = o + 8 + size + (size % 2);
		if (fourcc === "ALPH") alpha = true;
		if (fourcc === "VP8L") alpha = alpha || ((webp[o + 8 + 4] >> 4) & 1) === 1;
		if (fourcc === "ALPH" || fourcc === "VP8 " || fourcc === "VP8L")
			parts.push(webp.subarray(o, end));
		o = end;
	}
	if (!parts.some((p) => p.toString("ascii", 0, 3) === "VP8"))
		throw new Error("WebP has no image chunk");
	return { data: Buffer.concat(parts), alpha };
}

/**
 * @param {Buffer[]} frames still WebP files, all `width` x `height`
 * @param {{ width: number, height: number, durationMs: number, loop?: number, background?: number }} options
 *   loop 0 = forever; background is 0xAARRGGBB
 * @returns {Buffer}
 */
export function muxAnimatedWebp(frames, { width, height, durationMs, loop = 0, background = 0 }) {
	if (frames.length === 0) throw new Error("no frames");
	const parsed = frames.map(frameChunks);
	const anyAlpha = parsed.some((p) => p.alpha);

	const vp8x = Buffer.alloc(10);
	vp8x[0] = 0x02 | (anyAlpha ? 0x10 : 0); // animation (+ alpha)
	uint24(vp8x, 4, width - 1);
	uint24(vp8x, 7, height - 1);

	const anim = Buffer.alloc(6);
	// Background colour is stored as B, G, R, A.
	anim[0] = background & 0xff;
	anim[1] = (background >> 8) & 0xff;
	anim[2] = (background >> 16) & 0xff;
	anim[3] = (background >>> 24) & 0xff;
	anim.writeUInt16LE(loop, 4);

	const anmf = parsed.map(({ data }) => {
		const head = Buffer.alloc(16);
		uint24(head, 0, 0); // x / 2
		uint24(head, 3, 0); // y / 2
		uint24(head, 6, width - 1);
		uint24(head, 9, height - 1);
		uint24(head, 12, Math.max(1, Math.round(durationMs)));
		head[15] = 0x02; // no blending, no disposal: every frame is a full frame
		return chunk("ANMF", Buffer.concat([head, data]));
	});

	const body = Buffer.concat([
		Buffer.from("WEBP", "ascii"),
		chunk("VP8X", vp8x),
		chunk("ANIM", anim),
		...anmf,
	]);
	const header = Buffer.alloc(8);
	header.write("RIFF", 0, "ascii");
	header.writeUInt32LE(body.length, 4);
	return Buffer.concat([header, body]);
}
