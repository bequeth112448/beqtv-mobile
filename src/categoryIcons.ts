export function getCategoryIcon(category: string): string {
  const lower = category.trim().toLocaleLowerCase("tr-TR");
  if (lower === "tümü") return "📺";
  if (lower.includes("ulusal")) return "🇹🇷";
  if (lower.includes("haber")) return "📰";
  if (lower.includes("spor")) return "⚽";
  if (lower.includes("sinema") || lower.includes("film") || lower.includes("dizi")) return "🎬";
  if (lower.includes("müzik") || lower.includes("muzik") || lower.includes("music")) return "🎵";
  if (lower.includes("çocuk") || lower.includes("cocuk") || lower.includes("kids") || lower.includes("çizgi")) {
    return "🧸";
  }
  if (lower.includes("belgesel") || lower.includes("doğa") || lower.includes("tarih")) return "🌍";
  if (lower.includes("eğlence") || lower.includes("eglence") || lower.includes("yaşam")) return "🎭";
  if (lower.includes("yerel")) return "📡";
  return "📂";
}
