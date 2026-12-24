export function parseSemver(version: string): [number, number, number] | null {
  const cleaned = (version || "").trim().replace(/^v/i, "");
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [
    parseInt(match[1], 10) || 0,
    parseInt(match[2] || "0", 10) || 0,
    parseInt(match[3] || "0", 10) || 0
  ];
}

/**
 * Returns true ONLY when remoteTag represents a strictly newer version
 * than currentVersion (e.g. "v1.0.1" > "1.0.0" -> true, "v1.0.0" > "1.0.0" -> false).
 */
export function isRemoteVersionNewer(
  remoteTag: string,
  currentVersion: string
): boolean {
  const remote = parseSemver(remoteTag);
  const current = parseSemver(currentVersion);
  if (!remote || !current) return false;
  for (let i = 0; i < 3; i++) {
    if (remote[i] > current[i]) return true;
    if (remote[i] < current[i]) return false;
  }
  return false;
}

/**
 * Extracts a release tag (e.g. "v1.1.0") from a GitHub redirected release URL
 * such as "https://github.com/owner/repo/releases/tag/v1.1.0".
 */
export function extractReleaseTagFromUrl(url: string): string | null {
  const match = (url || "").match(/\/releases\/tag\/([^/?#]+)/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Extracts the latest release tag (e.g. "v1.3.0") from GitHub's public
 * releases.atom XML feed (no API rate limit, no HEAD redirect quirk on Android).
 */
export function extractReleaseTagFromAtom(xml: string): string | null {
  const entryMatch = (xml || "").match(/<entry>[\s\S]*?<\/entry>/i);
  if (!entryMatch?.[0]) return null;
  const entry = entryMatch[0];
  const linkMatch = entry.match(/href="([^"]*\/releases\/tag\/[^"]+)"/i);
  if (linkMatch?.[1]) {
    const fromLink = extractReleaseTagFromUrl(linkMatch[1]);
    if (fromLink) return fromLink;
  }
  const titleMatch = entry.match(/<title>\s*([^<\s]+)\s*<\/title>/i);
  if (titleMatch?.[1] && /^v?\d+\.\d+/i.test(titleMatch[1])) {
    return titleMatch[1].trim();
  }
  return null;
}
