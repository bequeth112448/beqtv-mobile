export type Channel = {
  id: string;
  name: string;
  url: string;
  category: string;
  logo?: string;
};

type M3uMetadata = {
  attributes: Record<string, string>;
  name: string;
};

const ATTRIBUTE_PATTERN = /([\w-]+)=(?:"([^"]*)"|'([^']*)')/g;

function makeId(value: string, index: number): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return slug ? `${slug}-${index}` : `channel-${index}`;
}

export function parseM3U(playlist: string): Channel[] {
  const channels: Channel[] = [];
  let metadata: M3uMetadata | null = null;

  for (const rawLine of playlist.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      const commaIndex = line.indexOf(",");
      const attributesText = commaIndex === -1 ? line : line.slice(0, commaIndex);
      const name = commaIndex === -1 ? "" : line.slice(commaIndex + 1).trim();
      const attributes: Record<string, string> = {};
      let match: RegExpExecArray | null;

      ATTRIBUTE_PATTERN.lastIndex = 0;
      while ((match = ATTRIBUTE_PATTERN.exec(attributesText)) !== null) {
        attributes[match[1]] = (match[2] ?? match[3] ?? "").trim();
      }

      metadata = { attributes, name };
      continue;
    }

    if (line.startsWith("#") || !metadata) continue;

    const { attributes, name } = metadata;
    metadata = null;
    if (!name) continue;

    let url: URL;
    try {
      url = new URL(line);
    } catch {
      continue;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") continue;

    channels.push({
      id: makeId(attributes["tvg-id"] || name, channels.length),
      name,
      url: url.toString(),
      category: attributes["group-title"]?.trim() || "Diğer",
      logo: attributes["tvg-logo"]?.trim() || undefined
    });
  }

  return channels;
}

function normalizeChannelMatchKey(name: string): string {
  const cleaned = (name || "")
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\b(fhd|uhd|4k|hd|sd|hevc|h265|raw|yedek|backup|vip|tr)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "");
  return cleaned;
}

/**
 * Finds alternative live channel entries with the same normalized channel name
 * (ignoring quality/backup suffixes like HD/FHD/Yedek) and distinct URLs so
 * live playback can automatically fail over when a source drops.
 */
export function findMatchingChannelBackups(
  target: Channel,
  allChannels: Channel[]
): Channel[] {
  const key = normalizeChannelMatchKey(target.name);
  const exactKey = (target.name || "").toLocaleLowerCase("tr-TR").trim();
  const seenUrls = new Set<string>([target.url]);
  const out: Channel[] = [target];

  for (const ch of allChannels) {
    if (!ch.url || seenUrls.has(ch.url)) continue;
    const matches =
      key.length >= 2
        ? normalizeChannelMatchKey(ch.name) === key
        : (ch.name || "").toLocaleLowerCase("tr-TR").trim() === exactKey;
    if (matches) {
      seenUrls.add(ch.url);
      out.push(ch);
    }
  }
  return out;
}
