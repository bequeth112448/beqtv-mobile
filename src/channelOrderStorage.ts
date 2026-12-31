import { File as ExpoFile, Paths } from "expo-file-system";
import type { Channel } from "./playlist";

const CHANNEL_ORDER_FILE = new ExpoFile(Paths.document, "beqtv-channel-order.json");

/** Pure helper: returns channels sorted by saved URL order, appending any unordered channels at the end. */
export function applyChannelOrder(channels: Channel[], orderUrls: string[]): Channel[] {
  if (!orderUrls || orderUrls.length === 0 || channels.length <= 1) return channels;
  const rank = new Map<string, number>();
  for (let i = 0; i < orderUrls.length; i++) {
    const url = orderUrls[i];
    if (url && !rank.has(url)) rank.set(url, i);
  }
  if (rank.size === 0) return channels;
  const ordered: Channel[] = [];
  const rest: Channel[] = [];
  for (const ch of channels) {
    if (rank.has(ch.url)) {
      ordered.push(ch);
    } else {
      rest.push(ch);
    }
  }
  ordered.sort((a, b) => (rank.get(a.url) ?? 0) - (rank.get(b.url) ?? 0));
  return [...ordered, ...rest];
}

/** Pure helper: swaps the channel at targetUrl up (-1) or down (+1) and returns the new persisted URL order array. */
export function moveChannelInOrder(
  channels: Channel[],
  currentOrder: string[],
  targetUrl: string,
  direction: -1 | 1
): string[] {
  const effective = applyChannelOrder(channels, currentOrder).map(c => c.url);
  const idx = effective.indexOf(targetUrl);
  if (idx < 0) return currentOrder;
  const nextIdx = idx + direction;
  if (nextIdx < 0 || nextIdx >= effective.length) return effective;
  const copy = [...effective];
  const tmp = copy[idx];
  copy[idx] = copy[nextIdx];
  copy[nextIdx] = tmp;
  return copy;
}

/** Pure helper: moves channel at fromUrl directly to the position of toUrl and returns the new URL order array. */
export function placeChannelAt(
  channels: Channel[],
  currentOrder: string[],
  fromUrl: string,
  toUrl: string
): string[] {
  if (!fromUrl || !toUrl || fromUrl === toUrl) return currentOrder;
  const effective = applyChannelOrder(channels, currentOrder).map(c => c.url);
  const fromIdx = effective.indexOf(fromUrl);
  const toIdx = effective.indexOf(toUrl);
  if (fromIdx < 0 || toIdx < 0) return effective;
  const copy = [...effective];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export async function loadChannelOrder(): Promise<string[]> {
  try {
    if (!CHANNEL_ORDER_FILE.exists) return [];
    const raw = await CHANNEL_ORDER_FILE.text();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((u): u is string => typeof u === "string" && u.length > 0);
  } catch {
    return [];
  }
}

export async function saveChannelOrder(orderUrls: string[]): Promise<void> {
  try {
    await CHANNEL_ORDER_FILE.write(JSON.stringify(orderUrls));
  } catch {
    // Ignore write failure on constrained storage
  }
}
