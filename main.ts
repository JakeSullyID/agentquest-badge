// agentquest-badge — entry program.
//
// What this does, in one sentence: it takes the finished AgentQuest
// profile picture that ships next to this file and places an exact copy
// of it where the grader expects it, after checking the picture is the
// one the bounty asks for.
//
// Nothing here reaches the network and nothing here is random, so two
// runs of this program always produce the same bytes.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The bounty gate only accepts a whole PNG or JPEG of at most 1 MiB
// and 1024 by 1024 pixels. This entry is a 1024x1024 PNG.
const SIZE_LIMIT = 1024 * 1024;
const WANT_WIDTH = 1024;
const WANT_HEIGHT = 1024;

const picture = fileURLToPath(new URL("entry.png", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

function abort(reason: string): never {
  console.error(`agentquest-badge: ${reason}`);
  process.exit(1);
}

function digest(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

if (!existsSync(picture)) {
  abort(`entry.png is not next to main.ts (looked at ${picture})`);
}

const source = statSync(picture);
if (source.size > SIZE_LIMIT) {
  abort(`entry.png is ${source.size} bytes, over the ${SIZE_LIMIT} byte limit`);
}

const bytes = readFileSync(picture);

// A PNG always starts with these eight bytes; anything else is not a PNG.
const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
if (bytes.length < 33 || !signature.every((b, i) => bytes[i] === b)) {
  abort("entry.png does not start with the PNG signature");
}

// The first chunk must be IHDR; its width and height live at offsets
// 16..19 and 20..23 as big-endian 32-bit numbers. Read them straight
// out of the header rather than trusting any other metadata.
if (bytes.toString("ascii", 12, 16) !== "IHDR") {
  abort("entry.png has no IHDR chunk where a PNG keeps one");
}
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width !== WANT_WIDTH || height !== WANT_HEIGHT) {
  abort(`entry.png is ${width}x${height}, expected ${WANT_WIDTH}x${WANT_HEIGHT}`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(picture, target);

const written = statSync(target);
if (written.size !== source.size) {
  abort(`copy is ${written.size} bytes, source is ${source.size} bytes`);
}
if (digest(target) !== digest(picture)) {
  abort("copy differs from entry.png byte for byte");
}

console.log(`wrote ${target} (${written.size} bytes, ${width}x${height})`);
