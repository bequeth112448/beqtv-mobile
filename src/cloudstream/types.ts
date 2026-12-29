export type PluginRuntimeType = "js-provider" | "cs3-dex";

export type PluginStatus = 0 | 1 | 2 | 3;

export type CloudStreamRepoManifest = {
  name: string;
  description?: string;
  iconUrl?: string;
  manifestVersion: number;
  pluginLists: string[];
};

export type CloudStreamPluginEntry = {
  id: string;
  name: string;
  internalName: string;
  description?: string;
  url: string;
  iconUrl?: string;
  version: number;
  apiVersion: number;
  status: PluginStatus;
  language?: string;
  authors: string[];
  tvTypes: string[];
  fileSize?: number;
  repositoryUrl: string;
  runtimeType: PluginRuntimeType;
};

export type CloudStreamRepo = {
  id: string;
  url: string;
  name: string;
  description?: string;
  iconUrl?: string;
  manifestVersion: number;
  pluginLists: string[];
  plugins: CloudStreamPluginEntry[];
  updatedAt: string;
};

export type InstalledPlugin = CloudStreamPluginEntry & {
  installedAt: string;
  enabled: boolean;
  repoName: string;
  repoId?: string;
  repoUrl?: string;
  inlineScript?: string;
  hasMainApi?: boolean;
};

export type ContentType = "Movie" | "TvSeries" | "Live" | "Anime" | "Other";

export type SearchResponseItem = {
  name: string;
  url: string;
  type: ContentType;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  quality?: string;
  year?: number;
  rating?: string;
};

export type HomePageList = {
  name: string;
  list: SearchResponseItem[];
};

export type EpisodeItem = {
  name: string;
  data: string;
  season?: number;
  episode?: number;
  posterUrl?: string;
  description?: string;
};

export type LoadResponse = {
  name: string;
  url: string;
  type: ContentType;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  backgroundPosterUrl?: string;
  plot?: string;
  year?: number;
  rating?: string;
  tags?: string[];
  dataUrl?: string;
  episodes?: EpisodeItem[];
};

export type ExtractorLink = {
  name: string;
  source: string;
  url: string;
  quality?: string;
  isM3u8?: boolean;
  headers?: Record<string, string>;
  pluginId?: string;
  pluginName?: string;
  pluginLanguage?: string;
};

export type CloudStreamBridge = {
  httpGet: (url: string, headers?: Record<string, string>) => Promise<string>;
  httpPost: (url: string, body: string, headers?: Record<string, string>) => Promise<string>;
  parseJson: <T = unknown>(text: string) => T;
  regexAll: (input: string, pattern: string, flags?: string) => string[][];
  resolveUrl: (baseUrl: string, relativeUrl: string) => string;
  base64Decode: (input: string) => string;
};

export type CloudStreamJsProvider = {
  name: string;
  mainUrl?: string;
  lang?: string;
  supportedTypes?: ContentType[];
  getMainPage: (bridge: CloudStreamBridge) => Promise<HomePageList[]>;
  search: (query: string, bridge: CloudStreamBridge) => Promise<SearchResponseItem[]>;
  load: (url: string, bridge: CloudStreamBridge) => Promise<LoadResponse>;
  loadLinks: (data: string, bridge: CloudStreamBridge) => Promise<ExtractorLink[]>;
};
