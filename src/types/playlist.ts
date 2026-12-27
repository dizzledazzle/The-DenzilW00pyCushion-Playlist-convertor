export type SourceFormat =
  | 'rekordbox-txt'
  | 'rekordbox-xml'
  | 'cue'
  | 'm3u'
  | 'csv'
  | 'text'
  | 'sample';

export type OutputFormat =
  | 'mixcloud'
  | 'youtube'
  | 'soundcloud'
  | 'cue'
  | 'csv'
  | 'plain';

export type TimestampStyle = 'auto' | 'mm:ss' | 'hh:mm:ss';

export type SeparatorStyle = ' - ' | ' — ' | ' | ' | ' · ';

export interface Track {
  id: string;
  artist: string;
  title: string;
  durationSec: number | null;
  timestampSec: number | null;
  bpm: string;
  key: string;
  genre: string;
  album: string;
}

export interface XmlPlaylistOption {
  id: string;
  name: string;
  path: string;
  trackCount: number;
  tracks: Track[];
}

export interface ParseResult {
  tracks: Track[];
  format: SourceFormat;
  encoding: string;
  playlistName?: string;
  mixArtist?: string;
  xmlPlaylists?: XmlPlaylistOption[];
  warning?: string;
}

export interface CleanupOptions {
  stripExtensions: boolean;
  stripLeadingNumbers: boolean;
  stripOriginalMix: boolean;
  stripEditTags: boolean;
  stripCatalogTags: boolean;
  cleanUnderscores: boolean;
  titleCase: boolean;
  deduplicate: boolean;
}

export interface FormatOptions {
  format: OutputFormat;
  includeTimestamps: boolean;
  timestampStyle: TimestampStyle;
  includeNumbers: boolean;
  separator: SeparatorStyle;
  titleFirst: boolean;
  includeBpmKey: boolean;
  overlapSeconds: number;
  startOffsetSeconds: number;
  includeHeader: boolean;
  cueAudioFilename: string;
}

export interface SavedSet {
  id: string;
  name: string;
  mixArtist: string;
  sourceFormat: SourceFormat;
  savedAt: string;
  tracks: Track[];
  cleanup: CleanupOptions;
  formatOptions: FormatOptions;
}
