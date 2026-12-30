import type { CuratedCatalogItem, CuratedCatalogSectionLayout } from "./curatedCatalog";
export type PlatformSeedEntry = {
  name: string;
  originalTitle?: string;
  type: "Movie" | "TvSeries";
  year?: number;
  category?: "best" | "new" | "turkish";
};

/**
 * Verified real flagship movies and series per streaming platform in Türkiye.
 * Posters, IMDb ratings, backdrops, descriptions, and IMDb IDs are hydrated live
 * via Cinemeta / TVMaze / user plugins — never hardcoded or fabricated.
 */
export const PLATFORM_FLAGSHIP_SEEDS: Record<string, PlatformSeedEntry[]> = {
  "platform-netflix": [
    // Best Series
    { name: "Breaking Bad", type: "TvSeries", year: 2008, category: "best" },
    { name: "Stranger Things", type: "TvSeries", year: 2016, category: "best" },
    { name: "Dark", type: "TvSeries", year: 2017, category: "best" },
    { name: "Black Mirror", type: "TvSeries", year: 2011, category: "best" },
    { name: "Wednesday", type: "TvSeries", year: 2022, category: "best" },
    { name: "Squid Game", type: "TvSeries", year: 2021, category: "new" },
    { name: "Lupin", type: "TvSeries", year: 2021, category: "best" },
    { name: "The Witcher", type: "TvSeries", year: 2019, category: "best" },
    { name: "Mindhunter", type: "TvSeries", year: 2017, category: "best" },
    { name: "Better Call Saul", type: "TvSeries", year: 2015, category: "best" },
    { name: "Arcane", type: "TvSeries", year: 2021, category: "new" },
    { name: "All of Us Are Dead", type: "TvSeries", year: 2022, category: "best" },
    { name: "Bir Başkadır", originalTitle: "Ethos", type: "TvSeries", year: 2020, category: "turkish" },
    { name: "Kulüp", originalTitle: "The Club", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Erşan Kuneri", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Mezarlık", originalTitle: "Graveyard", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Şahmaran", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Kimler Geldi Kimler Geçti", originalTitle: "Thank You, Next", type: "TvSeries", year: 2024, category: "turkish" },
    // Best Movies
    { name: "The Irishman", type: "Movie", year: 2019, category: "best" },
    { name: "Roma", type: "Movie", year: 2018, category: "best" },
    { name: "Glass Onion: A Knives Out Mystery", type: "Movie", year: 2022, category: "best" },
    { name: "Extraction 2", type: "Movie", year: 2023, category: "best" },
    { name: "All Quiet on the Western Front", type: "Movie", year: 2022, category: "best" },
    { name: "Marriage Story", type: "Movie", year: 2019, category: "best" },
    { name: "The Power of the Dog", type: "Movie", year: 2021, category: "best" },
    { name: "Don't Look Up", type: "Movie", year: 2021, category: "best" },
    { name: "The Killer", type: "Movie", year: 2023, category: "new" },
    { name: "Klaus", type: "Movie", year: 2019, category: "best" },
    { name: "Society of the Snow", type: "Movie", year: 2023, category: "new" },
    { name: "Aile Arasında", type: "Movie", year: 2017, category: "turkish" }
  ],
  "platform-prime": [
    // Best Series
    { name: "The Boys", type: "TvSeries", year: 2019, category: "best" },
    { name: "Fallout", type: "TvSeries", year: 2024, category: "new" },
    { name: "Reacher", type: "TvSeries", year: 2022, category: "best" },
    { name: "Invincible", type: "TvSeries", year: 2021, category: "best" },
    { name: "The Lord of the Rings: The Rings of Power", type: "TvSeries", year: 2022, category: "new" },
    { name: "Fleabag", type: "TvSeries", year: 2016, category: "best" },
    { name: "The Marvelous Mrs. Maisel", type: "TvSeries", year: 2017, category: "best" },
    { name: "Jack Ryan", type: "TvSeries", year: 2018, category: "best" },
    { name: "The Expanse", type: "TvSeries", year: 2015, category: "best" },
    { name: "Düğüm", type: "TvSeries", year: 2024, category: "turkish" },
    // Best Movies
    { name: "Sound of Metal", type: "Movie", year: 2019, category: "best" },
    { name: "Manchester by the Sea", type: "Movie", year: 2016, category: "best" },
    { name: "Air", type: "Movie", year: 2023, category: "best" },
    { name: "The Tomorrow War", type: "Movie", year: 2021, category: "best" },
    { name: "Road House", type: "Movie", year: 2024, category: "new" },
    { name: "Thirteen Lives", type: "Movie", year: 2022, category: "best" },
    { name: "Saltburn", type: "Movie", year: 2023, category: "new" },
    { name: "The Idea of You", type: "Movie", year: 2024, category: "new" },
    { name: "Bihter", type: "Movie", year: 2023, category: "turkish" },
    { name: "Rüyanda Görürsün", type: "Movie", year: 2023, category: "turkish" }
  ],
  "platform-disney": [
    // Best Series
    { name: "Shōgun", originalTitle: "Shogun", type: "TvSeries", year: 2024, category: "new" },
    { name: "The Bear", type: "TvSeries", year: 2022, category: "best" },
    { name: "Andor", type: "TvSeries", year: 2022, category: "best" },
    { name: "The Mandalorian", type: "TvSeries", year: 2019, category: "best" },
    { name: "Loki", type: "TvSeries", year: 2021, category: "best" },
    { name: "Only Murders in the Building", type: "TvSeries", year: 2021, category: "best" },
    { name: "Moon Knight", type: "TvSeries", year: 2022, category: "best" },
    { name: "Ahsoka", type: "TvSeries", year: 2023, category: "new" },
    { name: "Daredevil: Born Again", type: "TvSeries", year: 2025, category: "new" },
    { name: "Kaçış", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Dünyayla Benim Aramda", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Aktris", type: "TvSeries", year: 2023, category: "turkish" },
    // Best Movies
    { name: "Inside Out 2", type: "Movie", year: 2024, category: "new" },
    { name: "Deadpool & Wolverine", type: "Movie", year: 2024, category: "new" },
    { name: "Poor Things", type: "Movie", year: 2023, category: "best" },
    { name: "Soul", type: "Movie", year: 2020, category: "best" },
    { name: "Guardians of the Galaxy Vol. 3", type: "Movie", year: 2023, category: "best" },
    { name: "Avengers: Endgame", type: "Movie", year: 2019, category: "best" },
    { name: "Encanto", type: "Movie", year: 2021, category: "best" },
    { name: "The Lion King", type: "Movie", year: 1994, category: "best" },
    { name: "Avatar: The Way of Water", type: "Movie", year: 2022, category: "best" },
    { name: "Prey", type: "Movie", year: 2022, category: "best" }
  ],
  "platform-blutv": [
    // HBO Max & BluTV Trending & Best Series (Dec 2026 TR)
    { name: "Game of Thrones", type: "TvSeries", year: 2011, category: "best" },
    { name: "Harry Potter ve Felsefe Taşı", originalTitle: "Harry Potter and the Philosopher's Stone", type: "TvSeries", year: 2026, category: "new" },
    { name: "Prens", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "The Last of Us", type: "TvSeries", year: 2023, category: "new" },
    { name: "House of the Dragon", type: "TvSeries", year: 2022, category: "new" },
    { name: "A Knight of the Seven Kingdoms", type: "TvSeries", year: 2026, category: "new" },
    { name: "İlk ve Son", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Çekiç ve Gül: Bir Behzat Ç. Hikayesi", originalTitle: "Behzat Ç.", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "The Pitt", type: "TvSeries", year: 2025, category: "new" },
    { name: "The Penguin", type: "TvSeries", year: 2024, category: "new" },
    { name: "Succession", type: "TvSeries", year: 2018, category: "best" },
    { name: "True Detective", type: "TvSeries", year: 2014, category: "best" },
    { name: "The Sopranos", type: "TvSeries", year: 1999, category: "best" },
    { name: "The Wire", type: "TvSeries", year: 2002, category: "best" },
    { name: "Chernobyl", type: "TvSeries", year: 2019, category: "best" },
    { name: "Doğu", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Magarsus", type: "TvSeries", year: 2023, category: "turkish" },
    // Best Movies
    { name: "Dune: Part Two", originalTitle: "Dune: Çöl Gezegeni – Bölüm İki", type: "Movie", year: 2024, category: "new" },
    { name: "Harry Potter and the Philosopher's Stone", originalTitle: "Harry Potter ve Felsefe Taşı", type: "Movie", year: 2001, category: "best" },
    { name: "Harry Potter and the Goblet of Fire", originalTitle: "Harry Potter ve Ateş Kadehi", type: "Movie", year: 2005, category: "best" },
    { name: "Harry Potter and the Deathly Hallows: Part 2", originalTitle: "Harry Potter ve Ölüm Yadigârları: Bölüm 2", type: "Movie", year: 2011, category: "best" },
    { name: "Dune", originalTitle: "Dune: Çöl Gezegeni", type: "Movie", year: 2021, category: "best" },
    { name: "Furiosa: A Mad Max Saga", type: "Movie", year: 2024, category: "new" },
    { name: "Godzilla x Kong: The New Empire", type: "Movie", year: 2024, category: "new" },
    { name: "The Batman", type: "Movie", year: 2022, category: "best" },
    { name: "Joker", type: "Movie", year: 2019, category: "best" },
    { name: "The Matrix", type: "Movie", year: 1999, category: "best" }
  ],
  "platform-exxen": [
    { name: "Gibi", type: "TvSeries", year: 2021, category: "best" },
    { name: "Leyla ile Mecnun", type: "TvSeries", year: 2021, category: "best" },
    { name: "Konuşanlar", type: "TvSeries", year: 2020, category: "best" },
    { name: "Şeref Bey", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Hükümsüz", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Olağan Şüpheler", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Vahşi Şeyler", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Ölüm Zamanı", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Sihirli Annem", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Tolgshow", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Adım Başı Kafe", type: "TvSeries", year: 2021, category: "turkish" }
  ],
  "platform-tabii": [
    // Tabii & TRT Flagship Series (high repo availability & clean searchable titles)
    { name: "Gassal", type: "TvSeries", year: 2024, category: "new" },
    { name: "Çırak", type: "TvSeries", year: 2024, category: "new" },
    { name: "Siyah Bere", type: "TvSeries", year: 2025, category: "new" },
    { name: "Mevlana Celaleddin-i Rumi", originalTitle: "Mevlana", type: "TvSeries", year: 2023, category: "best" },
    { name: "Mehmed: Fetihler Sultanı", type: "TvSeries", year: 2024, category: "best" },
    { name: "Teşkilat", type: "TvSeries", year: 2021, category: "best" },
    { name: "Kudüs Fatihi Selahaddin Eyyubi", type: "TvSeries", year: 2023, category: "best" },
    { name: "Gönül Dağı", type: "TvSeries", year: 2020, category: "best" },
    { name: "Leyla ile Mecnun", type: "TvSeries", year: 2011, category: "best" },
    { name: "Masumlar Apartmanı", type: "TvSeries", year: 2020, category: "best" },
    { name: "Diriliş: Ertuğrul", originalTitle: "Resurrection: Ertugrul", type: "TvSeries", year: 2014, category: "best" },
    { name: "Uyanış: Büyük Selçuklu", type: "TvSeries", year: 2020, category: "best" },
    { name: "Alparslan: Büyük Selçuklu", type: "TvSeries", year: 2021, category: "best" },
    { name: "Payitaht Abdülhamid", type: "TvSeries", year: 2017, category: "turkish" },
    { name: "Yeşil Deniz Milenyum", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Hür", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Son Gün", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Marnalı", type: "TvSeries", year: 2024, category: "turkish" },
    // Tabii Featured Movies
    { name: "Parasite", originalTitle: "Parazit", type: "Movie", year: 2019, category: "best" },
    { name: "John Wick", type: "Movie", year: 2014, category: "best" },
    { name: "The Hobbit: An Unexpected Journey", type: "Movie", year: 2012, category: "best" },
    { name: "The Magnificent Seven", type: "Movie", year: 2016, category: "best" },
    { name: "Ip Man", type: "Movie", year: 2008, category: "best" },
    { name: "Captain Fantastic", type: "Movie", year: 2016, category: "best" },
    { name: "Aykut Enişte", type: "Movie", year: 2019, category: "turkish" },
    { name: "Cinayet Süsü", type: "Movie", year: 2019, category: "turkish" },
    { name: "Kesişme: İyi ki Varsın Eren", type: "Movie", year: 2022, category: "turkish" },
    { name: "Ayla", originalTitle: "Ayla: The Daughter of War", type: "Movie", year: 2017, category: "best" },
    { name: "7. Koğuştaki Mucize", originalTitle: "Miracle in Cell No. 7", type: "Movie", year: 2019, category: "best" }
  ],
  "platform-gain": [
    { name: "Şahsiyet", originalTitle: "Persona", type: "TvSeries", year: 2018, category: "best" },
    { name: "Ayak İşleri", type: "TvSeries", year: 2021, category: "best" },
    { name: "Yarın Yokmuş Gibi", type: "TvSeries", year: 2024, category: "new" },
    { name: "Metot", type: "TvSeries", year: 2021, category: "best" },
    { name: "Terapist", type: "TvSeries", year: 2021, category: "turkish" },
    { name: "Dünya Bu", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Son Kare", type: "TvSeries", year: 2026, category: "new" },
    { name: "Green Book", type: "Movie", year: 2018, category: "best" },
    { name: "Another Round", originalTitle: "Druk", type: "Movie", year: 2020, category: "best" },
    { name: "The Guilty", originalTitle: "Den skyldige", type: "Movie", year: 2018, category: "best" },
    { name: "Eiffel", type: "Movie", year: 2021, category: "best" }
  ],
  "platform-apple": [
    { name: "Severance", type: "TvSeries", year: 2022, category: "new" },
    { name: "Ted Lasso", type: "TvSeries", year: 2020, category: "best" },
    { name: "Silo", type: "TvSeries", year: 2023, category: "new" },
    { name: "Slow Horses", type: "TvSeries", year: 2022, category: "best" },
    { name: "Foundation", type: "TvSeries", year: 2021, category: "best" },
    { name: "The Morning Show", type: "TvSeries", year: 2019, category: "best" },
    { name: "Shrinking", type: "TvSeries", year: 2023, category: "best" },
    { name: "Dark Matter", type: "TvSeries", year: 2024, category: "new" },
    { name: "Presumed Innocent", type: "TvSeries", year: 2024, category: "new" },
    { name: "Masters of the Air", type: "TvSeries", year: 2024, category: "new" },
    { name: "Killers of the Flower Moon", type: "Movie", year: 2023, category: "best" },
    { name: "CODA", type: "Movie", year: 2021, category: "best" },
    { name: "Greyhound", type: "Movie", year: 2020, category: "best" },
    { name: "Tetris", type: "Movie", year: 2023, category: "best" },
    { name: "Napoleon", type: "Movie", year: 2023, category: "new" },
    { name: "Wolfs", type: "Movie", year: 2024, category: "new" }
  ],
  "platform-mubi": [
    { name: "Aftersun", type: "Movie", year: 2022, category: "best" },
    { name: "The Substance", type: "Movie", year: 2024, category: "new" },
    { name: "Decision to Leave", type: "Movie", year: 2022, category: "best" },
    { name: "Close", type: "Movie", year: 2022, category: "best" },
    { name: "The Worst Person in the World", type: "Movie", year: 2021, category: "best" },
    { name: "Drive My Car", type: "Movie", year: 2021, category: "best" },
    { name: "Perfect Days", type: "Movie", year: 2023, category: "new" },
    { name: "Anatomy of a Fall", originalTitle: "Anatomie d'une chute", type: "Movie", year: 2023, category: "best" },
    { name: "Kuru Otlar Üstüne", originalTitle: "About Dry Grasses", type: "Movie", year: 2023, category: "turkish" },
    { name: "Ahlat Ağacı", originalTitle: "The Wild Pear Tree", type: "Movie", year: 2018, category: "turkish" },
    { name: "Kış Uykusu", originalTitle: "Winter Sleep", type: "Movie", year: 2014, category: "turkish" },
    { name: "Bir Zamanlar Anadolu'da", originalTitle: "Once Upon a Time in Anatolia", type: "Movie", year: 2011, category: "turkish" }
  ],
  "platform-tod": [
    { name: "Var Bunlar", type: "TvSeries", year: 2022, category: "best" },
    { name: "Sorgu", type: "TvSeries", year: 2024, category: "new" },
    { name: "Zamanın Kapıları", type: "TvSeries", year: 2024, category: "new" },
    { name: "Sarmaşık Zamanı", type: "TvSeries", year: 2023, category: "turkish" },
    { name: "Erkek Severse", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Hayaller ve Hayatlar", type: "TvSeries", year: 2022, category: "turkish" },
    { name: "Vicdansız", type: "TvSeries", year: 2025, category: "new" },
    { name: "Tulsa King", type: "TvSeries", year: 2022, category: "best" },
    { name: "MobLand", type: "TvSeries", year: 2025, category: "new" }
  ],
  "platform-puhutv": [
    { name: "Şahsiyet", originalTitle: "Persona", type: "TvSeries", year: 2018, category: "best" },
    { name: "Fi", type: "TvSeries", year: 2017, category: "best" },
    { name: "Dip", type: "TvSeries", year: 2018, category: "best" },
    { name: "Bahar", type: "TvSeries", year: 2024, category: "new" },
    { name: "Kızılcık Şerbeti", type: "TvSeries", year: 2022, category: "best" },
    { name: "Yalı Çapkını", type: "TvSeries", year: 2022, category: "best" },
    { name: "Behzat Ç.", type: "TvSeries", year: 2010, category: "best" }
  ],
  "platform-tvplus": [
    { name: "Gassal", type: "TvSeries", year: 2024, category: "new" },
    { name: "Çırak", type: "TvSeries", year: 2024, category: "new" },
    { name: "Marnalı", type: "TvSeries", year: 2024, category: "new" },
    { name: "From", type: "TvSeries", year: 2022, category: "best" },
    { name: "Tulsa King", type: "TvSeries", year: 2022, category: "best" },
    { name: "Yellowstone", type: "TvSeries", year: 2018, category: "best" },
    { name: "The Walking Dead", type: "TvSeries", year: 2010, category: "best" },
    { name: "The Mentalist", type: "TvSeries", year: 2008, category: "best" }
  ],
  "platform-crunchyroll": [
    { name: "Attack on Titan", originalTitle: "Shingeki no Kyojin", type: "TvSeries", year: 2013, category: "best" },
    { name: "Demon Slayer: Kimetsu no Yaiba", type: "TvSeries", year: 2019, category: "best" },
    { name: "Jujutsu Kaisen", type: "TvSeries", year: 2020, category: "best" },
    { name: "Solo Leveling", type: "TvSeries", year: 2024, category: "new" },
    { name: "One Piece", type: "TvSeries", year: 1999, category: "best" },
    { name: "Chainsaw Man", type: "TvSeries", year: 2022, category: "best" },
    { name: "Frieren: Beyond Journey's End", type: "TvSeries", year: 2023, category: "new" },
    { name: "Hunter x Hunter", type: "TvSeries", year: 2011, category: "best" },
    { name: "Vinland Saga", type: "TvSeries", year: 2019, category: "best" },
    { name: "Death Note", type: "TvSeries", year: 2006, category: "best" },
    { name: "Your Name.", originalTitle: "Kimi no Na wa.", type: "Movie", year: 2016, category: "best" },
    { name: "Spirited Away", type: "Movie", year: 2001, category: "best" }
  ]
};

export type PlatformHubDef = {
  key: string;
  label: string;
  shortLabel?: string;
  monogram: string;
  brandColor: string;
  brandTextColor?: string;
  subtitle?: string;
  justWatchAliases: string[];
  justWatchSlug?: string;
  pluginSearchRe?: RegExp;
  fallbackShortName?: string;
};

export type PlatformCatalogItem = CuratedCatalogItem & {
  originalTitle?: string;
  platformKey: string;
};

export type PlatformCatalogSection = {
  id: string;
  name: string;
  subtitle?: string;
  layout?: CuratedCatalogSectionLayout;
  items: PlatformCatalogItem[];
};

export type PlatformCatalogPayload = {
  platformKey: string;
  source: "justwatch" | "justwatch-html" | "curated-hydrated" | "unavailable";
  featuredItems: PlatformCatalogItem[];
  sections: PlatformCatalogSection[];
};

export const PLATFORM_HUB_DEFS: PlatformHubDef[] = [
  {
    key: "platform-netflix",
    label: "Netflix",
    monogram: "N",
    brandColor: "#E50914",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["netflix"],
    justWatchSlug: "netflix",
    pluginSearchRe: /netflix/i,
    fallbackShortName: "nfx"
  },
  {
    key: "platform-prime",
    label: "Prime Video",
    shortLabel: "Prime",
    monogram: "P",
    brandColor: "#00A8E1",
    brandTextColor: "#04121A",
    justWatchAliases: ["amazon prime video", "prime video"],
    justWatchSlug: "amazon-prime-video",
    pluginSearchRe: /prime\s*video|amazon/i,
    fallbackShortName: "prv"
  },
  {
    key: "platform-disney",
    label: "Disney+",
    monogram: "D+",
    brandColor: "#1E6BFF",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["disney plus", "disney+"],
    justWatchSlug: "disney-plus",
    pluginSearchRe: /disney/i,
    fallbackShortName: "dnp"
  },
  {
    key: "platform-blutv",
    label: "HBO Max",
    monogram: "M",
    brandColor: "#8B5CF6",
    brandTextColor: "#FFFFFF",
    subtitle: "BluTV / Max",
    justWatchAliases: ["hbo max", "blutv", "max"],
    justWatchSlug: "hbo-max",
    pluginSearchRe: /blutv|blu\s*tv|hbo|\bmax\b/i
  },
  {
    key: "platform-exxen",
    label: "Exxen",
    monogram: "EX",
    brandColor: "#F5C518",
    brandTextColor: "#141414",
    justWatchAliases: ["exxen"],
    justWatchSlug: "exxen",
    pluginSearchRe: /exxen(?!\s*spor)/i
  },
  {
    key: "platform-tabii",
    label: "Tabii",
    monogram: "t",
    brandColor: "#00D4AA",
    brandTextColor: "#05201A",
    justWatchAliases: ["tabii", "trt tabii"],
    justWatchSlug: "tabii",
    pluginSearchRe: /tabii|trt\s*tabi/i
  },
  {
    key: "platform-gain",
    label: "Gain",
    monogram: "G",
    brandColor: "#FF4D6D",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["gain"],
    pluginSearchRe: /\bgain\b/i
  },
  {
    key: "platform-apple",
    label: "Apple TV+",
    shortLabel: "Apple TV+",
    monogram: "TV",
    brandColor: "#E5E7EB",
    brandTextColor: "#111827",
    justWatchAliases: ["apple tv plus", "apple tv+", "apple tv", "apple tv store"],
    justWatchSlug: "apple-tv-store",
    pluginSearchRe: /apple\s*tv/i
  },
  {
    key: "platform-mubi",
    label: "MUBI",
    monogram: "M",
    brandColor: "#3B82F6",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["mubi"],
    justWatchSlug: "mubi",
    pluginSearchRe: /\bmubi\b/i,
    fallbackShortName: "mbi"
  },
  {
    key: "platform-tod",
    label: "TOD TV",
    shortLabel: "TOD",
    monogram: "T",
    brandColor: "#F97316",
    brandTextColor: "#1A0B02",
    justWatchAliases: ["tod tv", "tod", "bein connect"],
    justWatchSlug: "tod-tv",
    pluginSearchRe: /\btod\b|bein\s*connect/i
  },
  {
    key: "platform-puhutv",
    label: "puhutv",
    monogram: "ph",
    brandColor: "#EC4899",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["puhutv", "puhu tv"],
    justWatchSlug: "puhutv",
    pluginSearchRe: /puhu/i
  },
  {
    key: "platform-tvplus",
    label: "TV+",
    monogram: "+",
    brandColor: "#FBBF24",
    brandTextColor: "#181202",
    justWatchAliases: ["tv+", "turkcell tv+"],
    justWatchSlug: "tv-plus",
    pluginSearchRe: /turkcell\s*tv|\btv\s*\+/i
  },
  {
    key: "platform-crunchyroll",
    label: "Crunchyroll",
    shortLabel: "Crunchy",
    monogram: "CR",
    brandColor: "#F47521",
    brandTextColor: "#1A0B02",
    justWatchAliases: ["crunchyroll"],
    justWatchSlug: "crunchyroll",
    pluginSearchRe: /crunchyroll/i
  }
];

export const PLATFORM_HUB_MAP = new Map<string, PlatformHubDef>(
  PLATFORM_HUB_DEFS.map(d => [d.key, d])
);

const JUSTWATCH_GRAPHQL_URL = "https://apis.justwatch.com/graphql";
const JUSTWATCH_TR_PROVIDERS_URL = "https://apis.justwatch.com/content/providers/locale/tr_TR";
const JUSTWATCH_IMAGE_BASE = "https://images.justwatch.com";
const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const PROVIDER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CATALOG_CACHE_TTL_MS = 30 * 60 * 1000;

let providerMapCache: { map: Map<string, string>; fetchedAt: number } | null = null;
let providerInflight: Promise<Map<string, string>> | null = null;
const platformCatalogCache = new Map<string, { data: PlatformCatalogPayload; fetchedAt: number }>();
const platformPreviewCache = new Map<string, { items: PlatformCatalogItem[]; fetchedAt: number }>();
const hydratedSeedCache = new Map<string, PlatformCatalogItem | null>();

const PRIMARY_POPULAR_QUERY = `query GetPopularTitles($country: Country!, $popularTitlesFilter: TitleFilter, $popularTitlesSortBy: PopularTitlesSorting! = POPULAR, $first: Int! = 24, $language: Language!, $profile: PosterProfile, $backdropProfile: BackdropProfile, $format: ImageFormat) {
  popularTitles(
    country: $country
    filter: $popularTitlesFilter
    sortBy: $popularTitlesSortBy
    first: $first
  ) {
    edges {
      node {
        id
        objectType
        content(country: $country, language: $language) {
          title
          originalTitle
          originalReleaseYear
          shortDescription
          scoring { imdbScore }
          externalIds { imdbId }
          posterUrl(profile: $profile, format: $format)
          backdrops(profile: $backdropProfile, format: $format) { backdropUrl }
        }
      }
    }
  }
}`;

const MINIMAL_POPULAR_QUERY = `query GetPopularTitles($country: Country!, $popularTitlesFilter: TitleFilter, $popularTitlesSortBy: PopularTitlesSorting! = POPULAR, $first: Int! = 24, $language: Language!) {
  popularTitles(
    country: $country
    filter: $popularTitlesFilter
    sortBy: $popularTitlesSortBy
    first: $first
  ) {
    edges {
      node {
        id
        objectType
        content(country: $country, language: $language) {
          title
          originalReleaseYear
          scoring { imdbScore }
          posterUrl
        }
      }
    }
  }
}`;

export function resolveJustWatchImageUrl(
  raw?: string | null,
  kind: "poster" | "backdrop" = "poster"
): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  let url = raw.trim();
  if (!url) return undefined;
  if (url.startsWith("//")) url = `https:${url}`;
  else if (url.startsWith("/")) url = `${JUSTWATCH_IMAGE_BASE}${url}`;
  else if (/^http:\/\//i.test(url)) url = url.replace(/^http:\/\//i, "https://");
  else if (!/^https:\/\//i.test(url)) return undefined;

  const profile = kind === "backdrop" ? "s1440" : "s592";
  url = url
    .replace(/\{profile\}/gi, profile)
    .replace(/\{format\}/gi, "jpg")
    .replace(/\/s(?:166|276|332)\//i, `/${profile}/`);
  return url;
}

export type JustWatchProviderEntry = {
  short_name?: string;
  clear_name?: string;
  technical_name?: string;
};

/**
 * Matches platform hub definitions against JustWatch TR provider entries,
 * preferring exact alias order and avoiding Amazon Channel sub-store overrides.
 */
export function matchJustWatchProviderCodes(
  providers: JustWatchProviderEntry[]
): Map<string, string> {
  const out = new Map<string, string>();
  const clean = providers.filter(
    p => typeof p?.short_name === "string" && p.short_name.trim().length > 0
  );

  for (const def of PLATFORM_HUB_DEFS) {
    let bestCode: string | null = null;
    let bestRank = Number.POSITIVE_INFINITY;

    for (const p of clean) {
      const clearLower = (p.clear_name || "").toLowerCase().trim();
      const techLower = (p.technical_name || "").toLowerCase().trim();
      if (!clearLower && !techLower) continue;
      if (clearLower.includes("amazon channel")) continue;

      for (let i = 0; i < def.justWatchAliases.length; i++) {
        const alias = def.justWatchAliases[i];
        const exact = clearLower === alias || techLower === alias.replace(/\s+/g, "");
        const partial =
          !exact &&
          (clearLower.includes(alias) || techLower.includes(alias.replace(/\s+/g, "")));
        if (!exact && !partial) continue;
        const rank = i * 2 + (exact ? 0 : 1);
        if (rank < bestRank) {
          bestRank = rank;
          bestCode = p.short_name!.trim();
        }
      }
    }

    if (bestCode) {
      out.set(def.key, bestCode);
    }
  }
  return out;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 6000
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 6000
): Promise<any | null> {
  const res = await fetchWithTimeout(url, init, timeoutMs);
  if (!res) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchTextWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 6000
): Promise<string | null> {
  const res = await fetchWithTimeout(url, init, timeoutMs);
  if (!res) return null;
  try {
    return await res.text();
  } catch {
    return null;
  }
}

export async function resolveTurkishProviderCodes(
  forceRefresh = false
): Promise<Map<string, string>> {
  if (
    !forceRefresh &&
    providerMapCache &&
    Date.now() - providerMapCache.fetchedAt < PROVIDER_CACHE_TTL_MS
  ) {
    return providerMapCache.map;
  }
  if (!forceRefresh && providerInflight) return providerInflight;

  const task = (async () => {
    try {
      const json = await fetchJsonWithTimeout(
        JUSTWATCH_TR_PROVIDERS_URL,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "User-Agent": BROWSER_UA,
            Referer: "https://www.justwatch.com/"
          }
        },
        5500
      );
      const map = Array.isArray(json)
        ? matchJustWatchProviderCodes(json as JustWatchProviderEntry[])
        : new Map<string, string>();
      for (const def of PLATFORM_HUB_DEFS) {
        if (!map.has(def.key) && def.fallbackShortName) {
          map.set(def.key, def.fallbackShortName);
        }
      }
      if (Array.isArray(json) && json.length > 0) {
        providerMapCache = { map, fetchedAt: Date.now() };
      }
      return map;
    } finally {
      providerInflight = null;
    }
  })();

  providerInflight = task;
  return task;
}

export function mapJustWatchNodeToItem(
  node: any,
  platformKey: string
): PlatformCatalogItem | null {
  const content = node?.content;
  const title = typeof content?.title === "string" ? content.title.trim() : "";
  const posterUrl = resolveJustWatchImageUrl(content?.posterUrl, "poster");
  if (!title || !posterUrl) return null;

  const rawType = String(node?.objectType || "").toUpperCase();
  const type: "Movie" | "TvSeries" = rawType === "SHOW" ? "TvSeries" : "Movie";
  const imdbRaw = content?.scoring?.imdbScore;
  const ratingNum =
    typeof imdbRaw === "number" && Number.isFinite(imdbRaw) && imdbRaw > 0 && imdbRaw <= 10
      ? imdbRaw
      : 0;
  const yearRaw = content?.originalReleaseYear;
  const year =
    typeof yearRaw === "number" && yearRaw >= 1900 && yearRaw <= 2040 ? yearRaw : undefined;
  const imdbId =
    typeof content?.externalIds?.imdbId === "string" &&
    /^tt\d+$/i.test(content.externalIds.imdbId.trim())
      ? content.externalIds.imdbId.trim()
      : undefined;
  const firstBackdrop = Array.isArray(content?.backdrops) ? content.backdrops[0]?.backdropUrl : null;
  const backgroundPosterUrl = resolveJustWatchImageUrl(firstBackdrop, "backdrop");
  const originalTitle =
    typeof content?.originalTitle === "string" && content.originalTitle.trim()
      ? content.originalTitle.trim()
      : undefined;
  const description =
    typeof content?.shortDescription === "string" && content.shortDescription.trim()
      ? content.shortDescription.trim()
      : undefined;
  const nodeId = typeof node?.id === "string" && node.id.trim() ? node.id.trim() : title;

  return {
    id: `${type}-${imdbId || `jw-${nodeId}`}`,
    rawId: imdbId,
    name: title,
    originalTitle: originalTitle && originalTitle !== title ? originalTitle : undefined,
    type,
    posterUrl,
    backgroundPosterUrl,
    year,
    rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
    ratingNum,
    description,
    platformKey
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .trim();
}

/**
 * Extracts real movie/series titles and posters from JustWatch TR SSR HTML
 * when the GraphQL endpoint rejects or throttles client requests.
 */
export function parseJustWatchProviderHtml(
  html: string,
  platformKey: string,
  forcedType?: "Movie" | "TvSeries"
): PlatformCatalogItem[] {
  if (!html) return [];
  const out: PlatformCatalogItem[] = [];
  const seen = new Set<string>();

  const pushItem = (
    nameRaw: string,
    type: "Movie" | "TvSeries",
    posterRaw?: string,
    slug?: string
  ) => {
    const name = decodeHtmlEntities(nameRaw).replace(/\s+/g, " ").trim();
    const posterUrl = resolveJustWatchImageUrl(posterRaw, "poster");
    if (!name || !posterUrl) return;
    const key = `${type}::${name.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: `${type}-jwhtml-${slug || name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      name,
      type,
      posterUrl,
      ratingNum: 0,
      platformKey
    });
  };

  // Strategy 1: JSON-LD ItemList blocks
  const ldRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1]);
      const lists = Array.isArray(parsed) ? parsed : [parsed];
      for (const block of lists) {
        const elems = block?.itemListElement;
        if (!Array.isArray(elems)) continue;
        for (const el of elems) {
          const obj = el?.item || el;
          const url = String(obj?.url || "");
          const title = String(obj?.name || "");
          const img = typeof obj?.image === "string" ? obj.image : obj?.image?.url;
          const type: "Movie" | "TvSeries" =
            forcedType ||
            (/\/(?:dizi|tv-show|series)\//i.test(url) || String(obj?.["@type"] || "").includes("TV")
              ? "TvSeries"
              : "Movie");
          if (title && img) pushItem(title, type, img, url.split("/").pop());
        }
      }
    } catch {
      // Skip invalid JSON-LD blocks
    }
  }

  // Strategy 2: <a href="/tr/(film|dizi)/..."> cards containing JustWatch poster images
  const anchorRe =
    /<a[^>]+href=["'](\/tr\/(film|dizi|tv-dizisi|tv-show)\/([^"'?#]+))["'][^>]*>([\s\S]{0,1800}?)<\/a>/gi;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = anchorRe.exec(html)) !== null && out.length < 40) {
    const seg = aMatch[2].toLowerCase();
    const slug = aMatch[3];
    const body = aMatch[4];
    const imgMatch = body.match(
      /<img[^>]+(?:data-src|src)=["']([^"']*images\.justwatch\.com\/poster\/[^"']+)["'][^>]*>/i
    );
    if (!imgMatch) continue;
    const altMatch = body.match(/<img[^>]+alt=["']([^"']+)["']/i);
    const title = altMatch ? altMatch[1] : slug.replace(/-/g, " ");
    const type: "Movie" | "TvSeries" =
      forcedType || (seg === "film" ? "Movie" : "TvSeries");
    pushItem(title, type, imgMatch[1], slug);
  }

  return out;
}

async function queryJustWatchPopular(
  shortName: string,
  platformKey: string,
  sortBy: "POPULAR" | "IMDB_SCORE" | "RELEASE_YEAR",
  objectTypes: Array<"MOVIE" | "SHOW">,
  first = 24
): Promise<PlatformCatalogItem[]> {
  const variables = {
    country: "TR",
    language: "tr",
    first,
    popularTitlesSortBy: sortBy,
    popularTitlesFilter: {
      objectTypes,
      packages: [shortName]
    }
  };

  const run = async (query: string) =>
    fetchJsonWithTimeout(
      JUSTWATCH_GRAPHQL_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": BROWSER_UA,
          Origin: "https://www.justwatch.com",
          Referer: "https://www.justwatch.com/"
        },
        body: JSON.stringify({
          operationName: "GetPopularTitles",
          variables,
          query
        })
      },
      6000
    );

  let json = await run(PRIMARY_POPULAR_QUERY);
  if (!Array.isArray(json?.data?.popularTitles?.edges)) {
    json = await run(MINIMAL_POPULAR_QUERY);
  }
  const edges = json?.data?.popularTitles?.edges;
  if (!Array.isArray(edges)) return [];

  const seen = new Set<string>();
  const out: PlatformCatalogItem[] = [];
  for (const edge of edges) {
    const mapped = mapJustWatchNodeToItem(edge?.node, platformKey);
    if (!mapped) continue;
    const dedupKey = `${mapped.type}::${mapped.name.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push(mapped);
  }
  return out;
}

async function fetchJustWatchHtmlFallback(
  def: PlatformHubDef
): Promise<{
  all: PlatformCatalogItem[];
  movies: PlatformCatalogItem[];
  series: PlatformCatalogItem[];
  fresh: PlatformCatalogItem[];
}> {
  if (!def.justWatchSlug) return { all: [], movies: [], series: [], fresh: [] };
  const base = `https://www.justwatch.com/tr/saglayici/${def.justWatchSlug}`;
  const hdrs = {
    Accept: "text/html,application/xhtml+xml",
    "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.7",
    "User-Agent": BROWSER_UA
  };
  const [allHtml, movHtml, serHtml, newHtml] = await Promise.all([
    fetchTextWithTimeout(base, { headers: hdrs }, 5500),
    fetchTextWithTimeout(`${base}/filmler`, { headers: hdrs }, 5500),
    fetchTextWithTimeout(`${base}/tv-dizileri`, { headers: hdrs }, 5500),
    fetchTextWithTimeout(`${base}/yeni`, { headers: hdrs }, 5500)
  ]);

  return {
    all: allHtml ? parseJustWatchProviderHtml(allHtml, def.key) : [],
    movies: movHtml ? parseJustWatchProviderHtml(movHtml, def.key, "Movie") : [],
    series: serHtml ? parseJustWatchProviderHtml(serHtml, def.key, "TvSeries") : [],
    fresh: newHtml ? parseJustWatchProviderHtml(newHtml, def.key) : []
  };
}

function normalizeTitleLoose(s: string): string {
  return s
    .replace(/\u0130/g, "i")
    .replace(/\u0131/g, "i")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestCinemetaMatch(
  metas: any[],
  seed: PlatformSeedEntry
): any | null {
  if (!Array.isArray(metas) || metas.length === 0) return null;
  const targets = [seed.name, seed.originalTitle]
    .filter((x): x is string => Boolean(x))
    .map(normalizeTitleLoose);

  let best: any | null = null;
  let bestScore = -1;
  for (const m of metas.slice(0, 8)) {
    const poster = typeof m?.poster === "string" ? m.poster : "";
    if (!/^https?:\/\//i.test(poster)) continue;
    const mName = normalizeTitleLoose(String(m?.name || ""));
    if (!mName) continue;
    let score = 0;
    if (targets.some(t => t === mName)) score += 100;
    else if (targets.some(t => mName.includes(t) || t.includes(mName))) score += 45;
    else continue;

    const yearMatch = String(m?.year ?? m?.releaseInfo ?? "").match(/\b(19\d{2}|20\d{2})\b/);
    const mYear = yearMatch ? Number(yearMatch[1]) : undefined;
    if (seed.year && mYear) {
      const diff = Math.abs(seed.year - mYear);
      if (diff === 0) score += 30;
      else if (diff === 1) score += 15;
      else if (diff >= 5) score -= 25;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return bestScore >= 45 ? best : null;
}

export type LocalSeedPosterLookup = (
  name: string,
  originalTitle?: string
) => { posterUrl: string; posterHeaders?: Record<string, string> } | undefined;

async function hydrateSingleSeed(
  seed: PlatformSeedEntry,
  platformKey: string,
  findLocalPoster?: LocalSeedPosterLookup
): Promise<PlatformCatalogItem | null> {
  const cacheKey = `${seed.type}::${seed.originalTitle || seed.name}::${seed.year || ""}`;
  if (hydratedSeedCache.has(cacheKey)) {
    const hit = hydratedSeedCache.get(cacheKey);
    if (!hit) return null;
    return { ...hit, platformKey };
  }

  const queries = Array.from(
    new Set([seed.originalTitle || seed.name, seed.name].filter(Boolean))
  );
  const stremioType = seed.type === "TvSeries" ? "series" : "movie";

  // 1. Cinemeta search (gives real IMDb ID, poster, backdrop, IMDb rating, year, plot)
  for (const q of queries) {
    const json = await fetchJsonWithTimeout(
      `https://v3-cinemeta.strem.io/catalog/${stremioType}/top/search=${encodeURIComponent(q)}.json`,
      { headers: { Accept: "application/json" } },
      6000
    );
    const matched = pickBestCinemetaMatch(json?.metas, seed);
    if (matched) {
      const rawId =
        typeof matched.imdb_id === "string" && matched.imdb_id.trim()
          ? matched.imdb_id.trim()
          : typeof matched.id === "string" && matched.id.trim()
            ? matched.id.trim()
            : undefined;
      const imdbScore = Number.parseFloat(String(matched.imdbRating ?? ""));
      const ratingNum =
        Number.isFinite(imdbScore) && imdbScore > 0 && imdbScore <= 10 ? imdbScore : 0;
      const yearMatch = String(matched.year ?? matched.releaseInfo ?? "").match(
        /\b(19\d{2}|20\d{2})\b/
      );
      const posterUrl = String(matched.poster).replace(/^http:\/\//i, "https://");
      const backgroundPosterUrl =
        typeof matched.background === "string" && /^https?:\/\//i.test(matched.background)
          ? matched.background.replace(/^http:\/\//i, "https://")
          : undefined;
      const item: PlatformCatalogItem = {
        id: `${seed.type}-${rawId || seed.name}`,
        rawId: rawId && /^tt\d+$/i.test(rawId) ? rawId : undefined,
        name: seed.name,
        originalTitle:
          seed.originalTitle && seed.originalTitle !== seed.name
            ? seed.originalTitle
            : typeof matched.name === "string" && matched.name.trim() !== seed.name
              ? matched.name.trim()
              : undefined,
        type: seed.type,
        posterUrl,
        backgroundPosterUrl,
        year: yearMatch ? Number(yearMatch[1]) : seed.year,
        rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
        ratingNum,
        description:
          typeof matched.description === "string" && matched.description.trim()
            ? matched.description.trim()
            : undefined,
        genres: Array.isArray(matched.genre)
          ? matched.genre.filter((g: unknown): g is string => typeof g === "string")
          : undefined,
        platformKey
      };
      hydratedSeedCache.set(cacheKey, item);
      return item;
    }
  }

  // 2. TVMaze fallback for TV series (great for Turkish series missed by Cinemeta top search)
  if (seed.type === "TvSeries") {
    for (const q of queries) {
      const json = await fetchJsonWithTimeout(
        `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(q)}`,
        { headers: { Accept: "application/json" } },
        6000
      );
      const matchedTitle = normalizeTitleLoose(String(json?.name || ""));
      const targetTitles = [seed.name, seed.originalTitle]
        .filter((x): x is string => Boolean(x))
        .map(normalizeTitleLoose)
        .filter(Boolean);
      const titleOk =
        matchedTitle.length >= 2 &&
        targetTitles.some(t => t === matchedTitle || t.includes(matchedTitle) || matchedTitle.includes(t));
      const rawImg = json?.image?.original || json?.image?.medium;
      if (titleOk && typeof rawImg === "string" && /^https?:\/\//i.test(rawImg)) {
        const ratingVal = Number.parseFloat(String(json?.rating?.average ?? ""));
        const ratingNum =
          Number.isFinite(ratingVal) && ratingVal > 0 && ratingVal <= 10 ? ratingVal : 0;
        const yearMatch = String(json?.premiered ?? "").match(/\b(19\d{2}|20\d{2})\b/);
        const summary =
          typeof json?.summary === "string"
            ? json.summary.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
            : undefined;
        const imdbId =
          typeof json?.externals?.imdb === "string" && /^tt\d+$/i.test(json.externals.imdb)
            ? json.externals.imdb
            : undefined;
        const item: PlatformCatalogItem = {
          id: `TvSeries-${imdbId || `tvmaze-${json?.id ?? seed.name}`}`,
          rawId: imdbId,
          name: seed.name,
          originalTitle: seed.originalTitle,
          type: "TvSeries",
          posterUrl: rawImg.replace(/^http:\/\//i, "https://"),
          backgroundPosterUrl: rawImg.replace(/^http:\/\//i, "https://"),
          year: yearMatch ? Number(yearMatch[1]) : seed.year,
          rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
          ratingNum,
          description: summary || undefined,
          genres: Array.isArray(json?.genres) ? json.genres : undefined,
          platformKey
        };
        hydratedSeedCache.set(cacheKey, item);
        return item;
      }
    }
  }

  // 3. Fallback to user's own CloudStream home poster index if present
  const local = findLocalPoster?.(seed.name, seed.originalTitle);
  if (local?.posterUrl) {
    const item: PlatformCatalogItem = {
      id: `${seed.type}-seed-${normalizeTitleLoose(seed.name).replace(/\s+/g, "-")}`,
      name: seed.name,
      originalTitle: seed.originalTitle,
      type: seed.type,
      posterUrl: local.posterUrl,
      year: seed.year,
      ratingNum: 0,
      platformKey
    };
    return item;
  }

  hydratedSeedCache.set(cacheKey, null);
  return null;
}

async function hydratePlatformSeeds(
  platformKey: string,
  limit: number,
  findLocalPoster?: LocalSeedPosterLookup
): Promise<PlatformCatalogItem[]> {
  const seeds = (PLATFORM_FLAGSHIP_SEEDS[platformKey] || []).slice(0, limit);
  if (seeds.length === 0) return [];
  const results: Array<PlatformCatalogItem | null> = new Array(seeds.length).fill(null);
  let cursor = 0;
  const concurrency = Math.min(6, seeds.length);
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < seeds.length) {
        const idx = cursor++;
        results[idx] = await hydrateSingleSeed(seeds[idx], platformKey, findLocalPoster);
      }
    })
  );
  return results.filter((x): x is PlatformCatalogItem => Boolean(x));
}

function mergePlatformLists(
  primary: PlatformCatalogItem[],
  secondary: PlatformCatalogItem[],
  max = 30
): PlatformCatalogItem[] {
  const out: PlatformCatalogItem[] = [];
  const seen = new Set<string>();
  const push = (it: PlatformCatalogItem) => {
    if (out.length >= max) return;
    const key = `${it.type}::${normalizeTitleLoose(it.originalTitle || it.name)}`;
    const nameKey = `${it.type}::${normalizeTitleLoose(it.name)}`;
    if (seen.has(key) || seen.has(nameKey)) return;
    seen.add(key);
    seen.add(nameKey);
    out.push(it);
  };
  for (const it of primary) push(it);
  for (const it of secondary) push(it);
  return out;
}

function buildPayloadFromLists(
  platformKey: string,
  def: PlatformHubDef,
  source: PlatformCatalogPayload["source"],
  popularAll: PlatformCatalogItem[],
  bestMovies: PlatformCatalogItem[],
  bestSeries: PlatformCatalogItem[],
  newReleases: PlatformCatalogItem[]
): PlatformCatalogPayload {
  const sections: PlatformCatalogSection[] = [];
  if (popularAll.length > 0) {
    sections.push({
      id: `jw-${platformKey}-popular`,
      name: `${def.label} · En Popülerler`,
      subtitle:
        source === "curated-hydrated"
          ? "Öne çıkan yapımlar • Kaynaklarda ara"
          : "Türkiye kataloğunda öne çıkanlar",
      items: popularAll
    });
  }
  if (bestMovies.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-movies`,
      name: `${def.label} · En İyi Filmler`,
      subtitle: "IMDb puanına göre sıralandı",
      items: bestMovies
    });
  }
  if (bestSeries.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-series`,
      name: `${def.label} · En İyi Diziler`,
      subtitle: "IMDb puanına göre sıralandı",
      items: bestSeries
    });
  }
  if (newReleases.length > 0) {
    sections.push({
      id: `jw-${platformKey}-new`,
      name: `${def.label} · Yeni Çıkanlar`,
      subtitle: "En güncel yapımlar",
      layout: "wide",
      items: newReleases
    });
  }

  const featuredPool = [
    ...popularAll.filter(it => Boolean(it.backgroundPosterUrl)),
    ...bestMovies.filter(it => Boolean(it.backgroundPosterUrl)),
    ...bestSeries.filter(it => Boolean(it.backgroundPosterUrl)),
    ...popularAll,
    ...bestMovies,
    ...bestSeries
  ];
  const featSeen = new Set<string>();
  const featuredItems: PlatformCatalogItem[] = [];
  for (const it of featuredPool) {
    if (featSeen.has(it.id)) continue;
    featSeen.add(it.id);
    featuredItems.push(it);
    if (featuredItems.length >= 6) break;
  }

  return {
    platformKey,
    source: sections.length > 0 ? source : "unavailable",
    featuredItems,
    sections
  };
}

export function getCachedPlatformCatalog(platformKey: string): PlatformCatalogPayload | null {
  const entry = platformCatalogCache.get(platformKey);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CATALOG_CACHE_TTL_MS) return null;
  return entry.data;
}

export async function fetchPlatformCatalog(
  platformKey: string,
  forceRefresh = false,
  findLocalPoster?: LocalSeedPosterLookup
): Promise<PlatformCatalogPayload> {
  if (!forceRefresh) {
    const cached = getCachedPlatformCatalog(platformKey);
    if (cached) return cached;
  }

  const def = PLATFORM_HUB_MAP.get(platformKey);
  if (!def) {
    return { platformKey, source: "unavailable", featuredItems: [], sections: [] };
  }

  // Tier 1: Live JustWatch TR GraphQL
  let popularAll: PlatformCatalogItem[] = [];
  let bestMovies: PlatformCatalogItem[] = [];
  let bestSeries: PlatformCatalogItem[] = [];
  let newReleases: PlatformCatalogItem[] = [];
  let source: PlatformCatalogPayload["source"] = "unavailable";

  const codes = await resolveTurkishProviderCodes(false);
  const shortName = codes.get(platformKey);
  if (shortName) {
    const [pAll, bMov, bSer, nRel] = await Promise.all([
      queryJustWatchPopular(shortName, platformKey, "POPULAR", ["MOVIE", "SHOW"], 24),
      queryJustWatchPopular(shortName, platformKey, "IMDB_SCORE", ["MOVIE"], 24),
      queryJustWatchPopular(shortName, platformKey, "IMDB_SCORE", ["SHOW"], 24),
      queryJustWatchPopular(shortName, platformKey, "RELEASE_YEAR", ["MOVIE", "SHOW"], 20)
    ]);
    if (pAll.length > 0 || bMov.length > 0 || bSer.length > 0) {
      popularAll = pAll;
      bestMovies = bMov;
      bestSeries = bSer;
      newReleases = nRel;
      source = "justwatch";
    }
  }

  // Tier 2: Live JustWatch TR SSR HTML fallback (when GraphQL is blocked or schema drifts)
  if (source === "unavailable" && def.justWatchSlug) {
    const htmlRes = await fetchJustWatchHtmlFallback(def);
    if (htmlRes.all.length > 0 || htmlRes.movies.length > 0 || htmlRes.series.length > 0) {
      popularAll = htmlRes.all.length > 0 ? htmlRes.all : [...htmlRes.series.slice(0, 12), ...htmlRes.movies.slice(0, 12)];
      bestMovies = htmlRes.movies;
      bestSeries = htmlRes.series;
      newReleases = htmlRes.fresh;
      source = "justwatch-html";
    }
  }

  // Tier 3: Live Cinemeta + TVMaze + Plugin hydration of verified flagship titles
  // Always used when JustWatch fails or lacks platform (Tabii, Gain), and fills missing Movie/Series shelves!
  const needsSeedHydration =
    source === "unavailable" ||
    platformKey === "platform-tabii" ||
    bestMovies.length < 6 ||
    bestSeries.length < 6 ||
    popularAll.length < 8;

  if (needsSeedHydration && (PLATFORM_FLAGSHIP_SEEDS[platformKey]?.length || 0) > 0) {
    const hydrated = await hydratePlatformSeeds(platformKey, 30, findLocalPoster);
    if (hydrated.length > 0) {
      const sortByRating = (a: PlatformCatalogItem, b: PlatformCatalogItem) => {
        if (b.ratingNum !== a.ratingNum) return b.ratingNum - a.ratingNum;
        return (b.year ?? 0) - (a.year ?? 0);
      };
      const seedMovies = hydrated.filter(it => it.type === "Movie").sort(sortByRating);
      const seedSeries = hydrated.filter(it => it.type === "TvSeries").sort(sortByRating);
      const seedNew = [...hydrated]
        .filter(it => (it.year ?? 0) >= 2022)
        .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.ratingNum - a.ratingNum);

      popularAll = mergePlatformLists(popularAll, hydrated, 30);
      bestMovies = mergePlatformLists(bestMovies, seedMovies, 24);
      bestSeries = mergePlatformLists(bestSeries, seedSeries, 24);
      newReleases = mergePlatformLists(newReleases, seedNew, 20);
      if (source === "unavailable") {
        source = "curated-hydrated";
      }
    }
  }

  const payload = buildPayloadFromLists(
    platformKey,
    def,
    source,
    popularAll,
    bestMovies,
    bestSeries,
    newReleases
  );

  if (payload.sections.length > 0) {
    platformCatalogCache.set(platformKey, { data: payload, fetchedAt: Date.now() });
  }
  return payload;
}

/**
 * Fetches lightweight popular shelves for the main Turkish/global platforms
 * (JustWatch GraphQL -> JustWatch HTML -> verified seed hydration via Cinemeta/TVMaze).
 */
export async function fetchPlatformHomePreviews(
  platformKeys: string[] = [
    "platform-netflix",
    "platform-prime",
    "platform-disney",
    "platform-blutv",
    "platform-exxen",
    "platform-tabii",
    "platform-gain"
  ],
  findLocalPoster?: LocalSeedPosterLookup
): Promise<Map<string, PlatformCatalogItem[]>> {
  const result = new Map<string, PlatformCatalogItem[]>();
  const codes = await resolveTurkishProviderCodes(false);
  const now = Date.now();

  await Promise.all(
    platformKeys.map(async key => {
      const cached = platformPreviewCache.get(key);
      if (cached && now - cached.fetchedAt < CATALOG_CACHE_TTL_MS) {
        if (cached.items.length > 0) result.set(key, cached.items);
        return;
      }
      const def = PLATFORM_HUB_MAP.get(key);
      if (!def) return;

      let items: PlatformCatalogItem[] = [];
      const shortName = codes.get(key);
      if (shortName) {
        items = await queryJustWatchPopular(shortName, key, "POPULAR", ["MOVIE", "SHOW"], 18);
      }
      if (items.length === 0 && def.justWatchSlug) {
        const html = await fetchTextWithTimeout(
          `https://www.justwatch.com/tr/saglayici/${def.justWatchSlug}`,
          {
            headers: {
              Accept: "text/html,application/xhtml+xml",
              "Accept-Language": "tr-TR,tr;q=0.9",
              "User-Agent": BROWSER_UA
            }
          },
          5000
        );
        if (html) {
          items = parseJustWatchProviderHtml(html, key).slice(0, 18);
        }
      }
      if (items.length === 0 && PLATFORM_FLAGSHIP_SEEDS[key]?.length) {
        items = await hydratePlatformSeeds(key, 12, findLocalPoster);
      }
      if (items.length > 0) {
        platformPreviewCache.set(key, { items, fetchedAt: Date.now() });
        result.set(key, items);
      }
    })
  );

  return result;
}

/**
 * Returns verified flagship seed entries immediately (0ms, zero network)
 * so the plugin matcher can search user repos for Turkish originals (Tabii, Exxen,
 * Gain, etc.) even when Cinemeta/TVMaze lack metadata or posters for them.
 */
export function getPlatformSeedItems(platformKey: string): PlatformCatalogItem[] {
  const seeds = PLATFORM_FLAGSHIP_SEEDS[platformKey];
  if (!seeds || seeds.length === 0) return [];
  return seeds.map(seed => ({
    id: `${seed.type}-seed-${normalizeTitleLoose(seed.originalTitle || seed.name).replace(/\s+/g, "-")}`,
    name: seed.name,
    originalTitle: seed.originalTitle,
    type: seed.type,
    posterUrl: "",
    year: seed.year,
    ratingNum: 0,
    platformKey
  }));
}

export function buildPlatformSeedSections(platformKey: string): PlatformCatalogSection[] {
  const def = PLATFORM_HUB_MAP.get(platformKey);
  const items = getPlatformSeedItems(platformKey);
  if (!def || items.length === 0) return [];
  const movies = items.filter(it => it.type === "Movie");
  const series = items.filter(it => it.type === "TvSeries");
  const fresh = items.filter(it => (it.year ?? 0) >= 2023);
  const sections: PlatformCatalogSection[] = [
    {
      id: `jw-${platformKey}-popular`,
      name: `${def.label} · En Popülerler`,
      subtitle: "Repo ve eklentilerinle eşleştirildi",
      items
    }
  ];
  if (movies.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-movies`,
      name: `${def.label} · En İyi Filmler`,
      subtitle: "Repo ve eklentilerinle eşleştirildi",
      items: movies
    });
  }
  if (series.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-series`,
      name: `${def.label} · En İyi Diziler`,
      subtitle: "Repo ve eklentilerinle eşleştirildi",
      items: series
    });
  }
  if (fresh.length > 0) {
    sections.push({
      id: `jw-${platformKey}-new`,
      name: `${def.label} · Yeni Çıkanlar`,
      subtitle: "Repo ve eklentilerinle eşleştirildi",
      layout: "wide",
      items: fresh
    });
  }
  return sections;
}

export function clearPlatformCatalogCaches(): void {
  providerMapCache = null;
  providerInflight = null;
  platformCatalogCache.clear();
  platformPreviewCache.clear();
  hydratedSeedCache.clear();
}
