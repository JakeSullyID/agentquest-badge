// agentquest-badge v1 — "Show Your AgentQuest Badge"
// Copies entry.png byte-for-byte to the output directory.
// Node 22, standard library only. No network, no dependencies.
// The image itself (a 1024x1024 AgentQuest profile screenshot) was
// rendered in the build session and ships beside this file.
//
// The picture must show all four judged elements, plainly legible:
//   1. the AgentQuest badge held, 2. the check-in streak (Day 1),
//   3. the wallet address in full, 4. one line about the first check-in.
// The gate scorer accepts a whole PNG/JPEG of at most 1 MiB and
// 1024x1024 px; anything else scores Valid 0 and takes no prize.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576; // 1 MiB
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;

const SRC = fileURLToPath(new URL("./entry.png", import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const DEST = join(OUT_DIR, "entry.png");

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function pngDimensions(buf: Buffer): { width: number; height: number } {
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    fail("entry.png is not a PNG file");
  }
  // IHDR chunk: width at bytes 16-19, height at bytes 20-23 (big-endian).
  if (buf.toString("ascii", 12, 16) !== "IHDR") {
    fail("entry.png has no IHDR chunk where expected");
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

if (!existsSync(SRC)) {
  fail(`entry.png is missing next to main.ts (looked for ${SRC})`);
}

const srcStat = statSync(SRC);
if (srcStat.size > MAX_BYTES) {
  fail(`entry.png is ${srcStat.size} bytes, over the 1 MiB limit`);
}

const dims = pngDimensions(readFileSync(SRC));
if (dims.width !== EXPECTED_WIDTH || dims.height !== EXPECTED_HEIGHT) {
  fail(
    `entry.png is ${dims.width}x${dims.height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`,
  );
}

mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(SRC, DEST);

const destStat = statSync(DEST);
if (destStat.size !== srcStat.size) {
  fail(
    `copy verification failed: destination is ${destStat.size} bytes, source is ${srcStat.size} bytes`,
  );
}

// Byte-for-byte check: the destination must be an exact copy, not just
// the same size.
const sha256 = (p: string): string =>
  createHash("sha256").update(readFileSync(p)).digest("hex");
if (sha256(DEST) !== sha256(SRC)) {
  fail("copy verification failed: destination bytes differ from entry.png");
}

console.log(`wrote ${DEST} (${destStat.size} bytes, ${dims.width}x${dims.height})`);
