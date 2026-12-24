import type { CloudStreamPluginEntry } from "./types";

/**
 * Minimal RFC-1951 raw DEFLATE decompressor in pure TypeScript (zero native/Node deps)
 * so we can inspect small .cs3 (ZIP) archives like MegaWio.cs3 directly in Hermes JS
 * and extract embedded sub-repository URLs (repo.json / repos-db.json).
 */
const FIXED_LIT_LEN = new Uint8Array(288);
for (let i = 0; i <= 143; i++) FIXED_LIT_LEN[i] = 8;
for (let i = 144; i <= 255; i++) FIXED_LIT_LEN[i] = 9;
for (let i = 256; i <= 279; i++) FIXED_LIT_LEN[i] = 7;
for (let i = 280; i <= 287; i++) FIXED_LIT_LEN[i] = 8;

const FIXED_DIST = new Uint8Array(32);
FIXED_DIST.fill(5);

const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
];

type HuffTree = {
  counts: Uint16Array;
  symbols: Uint16Array;
};

function buildHuffman(lengths: Uint8Array, count: number): HuffTree {
  const counts = new Uint16Array(16);
  for (let i = 0; i < count; i++) {
    const l = lengths[i];
    if (l > 0) counts[l]++;
  }
  const offsets = new Uint16Array(16);
  let sum = 0;
  for (let bits = 1; bits <= 15; bits++) {
    offsets[bits] = sum;
    sum += counts[bits];
  }
  const symbols = new Uint16Array(sum);
  for (let i = 0; i < count; i++) {
    const l = lengths[i];
    if (l > 0) {
      symbols[offsets[l]++] = i;
    }
  }
  return { counts, symbols };
}

export function inflateRawDeflate(src: Uint8Array, maxOutBytes = 4 * 1024 * 1024): Uint8Array {
  let bitPos = 0;
  const totalBits = src.length * 8;

  function readBits(n: number): number {
    let val = 0;
    for (let i = 0; i < n; i++) {
      if (bitPos >= totalBits) throw new Error("EOF");
      const byteIdx = bitPos >>> 3;
      const bitIdx = bitPos & 7;
      val |= ((src[byteIdx] >>> bitIdx) & 1) << i;
      bitPos++;
    }
    return val;
  }

  function decodeSymbol(tree: HuffTree): number {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= readBits(1);
      const count = tree.counts[len];
      if (code - count < first) {
        return tree.symbols[index + (code - first)];
      }
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error("Invalid Huffman code");
  }

  let out = new Uint8Array(Math.min(Math.max(src.length * 3, 16384), maxOutBytes));
  let outLen = 0;

  function pushByte(b: number) {
    if (outLen >= maxOutBytes) throw new Error("Max inflate size exceeded");
    if (outLen >= out.length) {
      const next = new Uint8Array(Math.min(out.length * 2, maxOutBytes));
      next.set(out);
      out = next;
    }
    out[outLen++] = b;
  }

  let bfinal = 0;
  while (!bfinal) {
    bfinal = readBits(1);
    const btype = readBits(2);

    if (btype === 0) {
      // Uncompressed block
      bitPos = (bitPos + 7) & ~7;
      const len = readBits(16);
      readBits(16); // nlen
      const byteStart = bitPos >>> 3;
      for (let i = 0; i < len; i++) {
        pushByte(src[byteStart + i]);
      }
      bitPos += len * 8;
    } else if (btype === 1 || btype === 2) {
      let litTree: HuffTree;
      let distTree: HuffTree;

      if (btype === 1) {
        litTree = buildHuffman(FIXED_LIT_LEN, 288);
        distTree = buildHuffman(FIXED_DIST, 32);
      } else {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLengths = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) {
          clLengths[CL_ORDER[i]] = readBits(3);
        }
        const clTree = buildHuffman(clLengths, 19);
        const allLengths = new Uint8Array(hlit + hdist);
        let idx = 0;
        while (idx < hlit + hdist) {
          const sym = decodeSymbol(clTree);
          if (sym < 16) {
            allLengths[idx++] = sym;
          } else if (sym === 16) {
            const rep = readBits(2) + 3;
            const prev = idx > 0 ? allLengths[idx - 1] : 0;
            for (let r = 0; r < rep && idx < allLengths.length; r++) allLengths[idx++] = prev;
          } else if (sym === 17) {
            const rep = readBits(3) + 3;
            for (let r = 0; r < rep && idx < allLengths.length; r++) allLengths[idx++] = 0;
          } else {
            const rep = readBits(7) + 11;
            for (let r = 0; r < rep && idx < allLengths.length; r++) allLengths[idx++] = 0;
          }
        }
        litTree = buildHuffman(allLengths.subarray(0, hlit), hlit);
        distTree = buildHuffman(allLengths.subarray(hlit), hdist);
      }

      while (true) {
        const sym = decodeSymbol(litTree);
        if (sym === 256) break;
        if (sym < 256) {
          pushByte(sym);
        } else {
          const lenIdx = sym - 257;
          const length = LEN_BASE[lenIdx] + (LEN_EXTRA[lenIdx] ? readBits(LEN_EXTRA[lenIdx]) : 0);
          const distSym = decodeSymbol(distTree);
          const distance =
            DIST_BASE[distSym] + (DIST_EXTRA[distSym] ? readBits(DIST_EXTRA[distSym]) : 0);
          for (let i = 0; i < length; i++) {
            pushByte(out[outLen - distance]);
          }
        }
      }
    } else {
      throw new Error("Invalid DEFLATE block");
    }
  }

  return out.subarray(0, outLen);
}

function readU32LE(buf: Uint8Array, off: number): number {
  return (
    (buf[off] |
      (buf[off + 1] << 8) |
      (buf[off + 2] << 16) |
      (buf[off + 3] << 24)) >>>
    0
  );
}

function readU16LE(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}

function extractAsciiUrlsFromBytes(bytes: Uint8Array): string[] {
  let ascii = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : " ";
  }
  const matches =
    ascii.match(
      /https?:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+?(?:repo\.json|repos-db\.json|plugins\.json|[A-Z]{2,4}\.json)(?:\?[A-Za-z0-9._~=&%-]*)?/gi
    ) || [];
  return Array.from(new Set(matches));
}

export function extractRepoUrlsFromCs3Bytes(zipBytes: Uint8Array): string[] {
  const found = new Set<string>();
  let offset = 0;

  while (offset + 30 <= zipBytes.length) {
    if (readU32LE(zipBytes, offset) !== 0x04034b50) break;
    const method = readU16LE(zipBytes, offset + 8);
    const compSize = readU32LE(zipBytes, offset + 18);
    const nameLen = readU16LE(zipBytes, offset + 26);
    const extraLen = readU16LE(zipBytes, offset + 28);

    let entryName = "";
    for (let i = 0; i < nameLen; i++) {
      entryName += String.fromCharCode(zipBytes[offset + 30 + i]);
    }

    const dataStart = offset + 30 + nameLen + extraLen;
    if (dataStart + compSize > zipBytes.length) break;

    if (entryName.endsWith(".dex") || entryName.endsWith(".json")) {
      const slice = zipBytes.subarray(dataStart, dataStart + compSize);
      try {
        const raw =
          method === 0
            ? slice
            : method === 8
              ? inflateRawDeflate(slice)
              : null;
        if (raw) {
          for (const u of extractAsciiUrlsFromBytes(raw)) {
            found.add(u);
          }
        }
      } catch {
        // Ignore corrupt or huge entry
      }
    }

    offset = dataStart + compSize;
  }

  return Array.from(found);
}

/**
 * Discovers sub-repository URLs for bulk repo-installer plugins (like MegaWio / MegaRepo).
 * Checks both the .cs3 DEX binary string table and sibling repos-db.json manifests.
 */
export async function discoverSubRepoUrlsForPlugin(
  plugin: CloudStreamPluginEntry
): Promise<string[]> {
  const fromReposDb: string[] = [];
  const fromDexFallback: string[] = [];
  const dbUrlsToExpand = new Set<string>();

  // 1. Inspect small/medium .cs3 archives (< 512 KB) directly for embedded repo.json / repos-db.json URLs
  if (!plugin.fileSize || plugin.fileSize < 512 * 1024) {
    try {
      const resp = await fetch(plugin.url);
      if (resp.ok) {
        const bytes = new Uint8Array(await resp.arrayBuffer());
        const urls = extractRepoUrlsFromCs3Bytes(bytes);
        for (const u of urls) {
          if (/repos-db\.json/i.test(u)) {
            dbUrlsToExpand.add(u);
          } else if (/repo\.json|[A-Z]{2,4}\.json/i.test(u)) {
            fromDexFallback.push(u);
          }
        }
      }
    } catch {
      // Ignore network fetch error on .cs3 inspection
    }
  }

  // 2. Also probe sibling repos-db.json next to plugin.url
  try {
    dbUrlsToExpand.add(new URL("./repos-db.json", plugin.url).toString());
  } catch {
    // Ignore invalid URL
  }

  // 3. Expand any discovered repos-db.json lists first (authoritative branch URLs)
  await Promise.all(
    Array.from(dbUrlsToExpand).map(async dbUrl => {
      try {
        const res = await fetch(dbUrl, {
          headers: { Accept: "application/json, text/plain, */*" }
        });
        if (!res.ok) return;
        const json = (await res.json()) as unknown;
        if (!Array.isArray(json)) return;
        for (const entry of json) {
          if (typeof entry === "string" && entry.trim()) {
            fromReposDb.push(new URL(entry.trim(), dbUrl).toString());
          } else if (
            entry &&
            typeof entry === "object" &&
            typeof (entry as Record<string, unknown>).url === "string"
          ) {
            fromReposDb.push(
              new URL(String((entry as Record<string, unknown>).url).trim(), dbUrl).toString()
            );
          }
        }
      } catch {
        // Ignore missing repos-db.json
      }
    })
  );

  // Exclude the parent repo itself and deduplicate while prioritizing repos-db.json entries
  const selfClean = plugin.repositoryUrl.split("?")[0].toLowerCase();
  const ordered = [...fromReposDb, ...fromDexFallback];
  const result: string[] = [];
  const seenClean = new Set<string>();

  for (const u of ordered) {
    const clean = u.split("?")[0].toLowerCase();
    if (clean === selfClean || seenClean.has(clean)) continue;
    seenClean.add(clean);
    result.push(u);
  }

  return result;
}
