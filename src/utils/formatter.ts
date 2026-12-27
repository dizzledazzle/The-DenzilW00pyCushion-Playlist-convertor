import { CleanupOptions, FormatOptions, TimestampStyle, Track } from '../types/playlist';

export const DEFAULT_CLEANUP_OPTIONS: CleanupOptions = {
  stripExtensions: true,
  stripLeadingNumbers: true,
  stripOriginalMix: true,
  stripEditTags: false,
  stripCatalogTags: true,
  cleanUnderscores: true,
  titleCase: false,
  deduplicate: false,
};

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  format: 'mixcloud',
  includeTimestamps: true,
  timestampStyle: 'auto',
  includeNumbers: false,
  separator: ' - ',
  titleFirst: false,
  includeBpmKey: false,
  overlapSeconds: 20,
  startOffsetSeconds: 0,
  includeHeader: false,
  cueAudioFilename: 'mix.mp3',
};

const MINOR_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'from',
  'in',
  'into',
  'nor',
  'of',
  'on',
  'or',
  'out',
  'over',
  'per',
  'so',
  'the',
  'to',
  'up',
  'vs',
  'with',
]);

function toTitleCase(input: string): string {
  const words = input.split(/\s+/);
  return words
    .map((word, index) => {
      if (!word) return word;
      // Preserve acronyms (all caps 2-4 letters like UK, DJ, VIP, NYC, EP)
      if (/^[A-Z0-9]{2,4}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (index > 0 && index < words.length - 1 && MINOR_WORDS.has(lower)) {
        return lower;
      }
      return lower.replace(/(^|[(\["'\/-])([a-z])/, (_, p1, p2) => p1 + p2.toUpperCase());
    })
    .join(' ');
}

export function cleanField(value: string, cleanup: CleanupOptions): string {
  let out = value;

  if (cleanup.stripExtensions) {
    out = out.replace(/\.(mp3|wav|flac|aiff|aif|m4a|aac|ogg|opus|wma)$/i, '');
  }

  if (cleanup.cleanUnderscores) {
    out = out.replace(/_/g, ' ');
  }

  if (cleanup.stripLeadingNumbers) {
    out = out.replace(/^\d{1,3}\s*[.)]\s+/, '');
  }

  if (cleanup.stripCatalogTags) {
    // Matches trailing or inline bracketed catalog codes like [PG004], [XYZ-012], (CAT#45)
    out = out.replace(/\s*\[[A-Z0-9#\-_. ]{2,14}\]\s*/gi, ' ');
    out = out.replace(/\s*\(cat[#:\s]*[A-Z0-9\-_]+\)/gi, ' ');
  }

  if (cleanup.stripOriginalMix) {
    out = out.replace(/\s*[\[(]\s*original\s*(mix|version)?\s*[\])]/gi, '');
    out = out.replace(/\s*-\s*original\s*(mix|version)\s*$/i, '');
  }

  if (cleanup.stripEditTags) {
    out = out.replace(
      /\s*[\[(]\s*(clean|dirty|explicit|radio\s*edit|extended\s*mix|extended|club\s*mix|intro\s*edit|intro|short\s*edit|main|album\s*version|single\s*version|acapella|instrumental|dirty\s*extended|clean\s*extended)\s*[\])]/gi,
      ''
    );
  }

  out = out.replace(/\s{2,}/g, ' ').trim();

  if (cleanup.titleCase && out) {
    out = toTitleCase(out);
  }

  return out;
}

export function getCleanedTracks(
  tracks: Track[],
  cleanup: CleanupOptions
): { tracks: Track[]; duplicateCount: number } {
  const seen = new Set<string>();
  const result: Track[] = [];
  let duplicateCount = 0;

  for (const track of tracks) {
    const artist = cleanField(track.artist, cleanup);
    const title = cleanField(track.title, cleanup);

    if (cleanup.deduplicate) {
      const key = `${artist.toLowerCase()}||${title.toLowerCase()}`;
      if (seen.has(key)) {
        duplicateCount++;
        continue;
      }
      seen.add(key);
    }

    result.push({
      ...track,
      artist,
      title,
    });
  }

  return { tracks: result, duplicateCount };
}

export function formatSeconds(
  seconds: number,
  style: TimestampStyle = 'auto',
  forceHours = false
): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const useHours = style === 'hh:mm:ss' || (style === 'auto' && (hrs > 0 || forceHours));
  if (useHours) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  const totalMins = Math.floor(safe / 60);
  return `${String(totalMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCueTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const totalMins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(totalMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:00`;
}

/**
 * Resolves effective timestamps for every track:
 * - Uses explicit track.timestampSec when present (e.g. from CUE file or Live Tap Marker)
 * - Otherwise auto-calculates cumulatively from durations with transition overlap & start offset
 */
export function computeTrackTimestamps(
  tracks: Track[],
  overlapSeconds: number,
  startOffsetSeconds: number
): (number | null)[] {
  const hasAnyDuration = tracks.some((t) => t.durationSec !== null && t.durationSec > 0);
  const hasAnyExplicit = tracks.some((t) => t.timestampSec !== null);

  if (!hasAnyDuration && !hasAnyExplicit) {
    return tracks.map(() => null);
  }

  const result: (number | null)[] = [];
  let cursor = Math.max(0, startOffsetSeconds);

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    if (track.timestampSec !== null && track.timestampSec >= 0) {
      result.push(track.timestampSec);
      if (track.durationSec !== null && track.durationSec > 0) {
        cursor = track.timestampSec + Math.max(15, track.durationSec - overlapSeconds);
      } else {
        cursor = track.timestampSec;
      }
    } else if (hasAnyDuration) {
      result.push(i === 0 ? Math.max(0, startOffsetSeconds) : cursor);
      const dur = track.durationSec && track.durationSec > 0 ? track.durationSec : 180;
      cursor += Math.max(15, dur - overlapSeconds);
    } else {
      result.push(null);
    }
  }

  return result;
}

export function formatOutput(
  tracks: Track[],
  cleanup: CleanupOptions,
  options: FormatOptions,
  mixTitle: string,
  mixArtist: string
): { content: string; extension: string; mimeType: string; trackCount: number; duplicateCount: number } {
  const { tracks: cleaned, duplicateCount } = getCleanedTracks(tracks, cleanup);
  const timestamps = computeTrackTimestamps(
    cleaned,
    options.overlapSeconds,
    options.startOffsetSeconds
  );

  const maxTimestamp = timestamps.reduce<number>(
    (acc, val) => (val !== null && val > acc ? val : acc),
    0
  );
  const forceHours = maxTimestamp >= 3600;

  if (options.format === 'csv') {
    const escapeCsv = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    const headers = ['#', 'Timestamp', 'Artist', 'Title', 'BPM', 'Key', 'Genre', 'Album', 'Duration'];
    const rows = cleaned.map((track, idx) => {
      const ts = timestamps[idx];
      const tsStr = ts !== null ? formatSeconds(ts, options.timestampStyle, forceHours) : '';
      const durStr = track.durationSec !== null ? formatSeconds(track.durationSec, 'mm:ss') : '';
      return [
        String(idx + 1),
        tsStr,
        track.artist,
        track.title,
        track.bpm,
        track.key,
        track.genre,
        track.album,
        durStr,
      ]
        .map(escapeCsv)
        .join(',');
    });

    return {
      content: [headers.join(','), ...rows].join('\n'),
      extension: 'csv',
      mimeType: 'text/csv;charset=utf-8',
      trackCount: cleaned.length,
      duplicateCount,
    };
  }

  if (options.format === 'cue') {
    const titleVal = (mixTitle || 'DJ Mix').replace(/"/g, "'");
    const performerVal = (mixArtist || 'Various Artists').replace(/"/g, "'");
    const fileVal = (options.cueAudioFilename || 'mix.mp3').replace(/"/g, "'");

    const lines: string[] = [
      `PERFORMER "${performerVal}"`,
      `TITLE "${titleVal}"`,
      `FILE "${fileVal}" MP3`,
    ];

    cleaned.forEach((track, idx) => {
      const trackNum = String(idx + 1).padStart(2, '0');
      const ts = timestamps[idx] ?? idx * 180;
      lines.push(`  TRACK ${trackNum} AUDIO`);
      lines.push(`    TITLE "${(track.title || 'Untitled').replace(/"/g, "'")}"`);
      lines.push(`    PERFORMER "${(track.artist || 'Unknown Artist').replace(/"/g, "'")}"`);
      lines.push(`    INDEX 01 ${formatCueTimestamp(ts)}`);
    });

    return {
      content: lines.join('\n'),
      extension: 'cue',
      mimeType: 'text/plain;charset=utf-8',
      trackCount: cleaned.length,
      duplicateCount,
    };
  }

  // Mixcloud, YouTube, SoundCloud, Plain Text
  const lines: string[] = [];

  if (options.includeHeader && (mixTitle || mixArtist)) {
    const header = mixArtist && mixTitle ? `${mixArtist} - ${mixTitle}` : mixTitle || mixArtist;
    lines.push(header);
    lines.push('Tracklist:');
    lines.push('');
  }

  cleaned.forEach((track, idx) => {
    const parts: string[] = [];

    if (options.includeTimestamps) {
      let ts = timestamps[idx];
      // YouTube chapters require the first chapter at 00:00
      if (options.format === 'youtube' && idx === 0 && ts !== null && ts !== 0) {
        ts = 0;
      }
      if (ts !== null) {
        parts.push(formatSeconds(ts, options.timestampStyle, forceHours));
      }
    }

    if (options.includeNumbers) {
      parts.push(`${idx + 1}.`);
    }

    const first = options.titleFirst ? track.title : track.artist;
    const second = options.titleFirst ? track.artist : track.title;
    let body = '';
    if (first && second) {
      body = `${first}${options.separator}${second}`;
    } else {
      body = first || second || 'Untitled Track';
    }

    if (options.includeBpmKey) {
      const extras = [track.bpm ? `${track.bpm} BPM` : '', track.key || ''].filter(Boolean);
      if (extras.length > 0) {
        body += ` [${extras.join(' / ')}]`;
      }
    }

    parts.push(body);
    lines.push(parts.join(' '));
  });

  return {
    content: lines.join('\n'),
    extension: 'txt',
    mimeType: 'text/plain;charset=utf-8',
    trackCount: cleaned.length,
    duplicateCount,
  };
}

export function slugifyFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'thedizzlerecordbox-tracklist';
}

export function getTotalEstimatedDuration(
  tracks: Track[],
  overlapSeconds: number,
  startOffsetSeconds: number
): number | null {
  const hasAnyDuration = tracks.some((t) => t.durationSec !== null && t.durationSec > 0);
  if (!hasAnyDuration) {
    const lastTs = tracks.reduce<number | null>(
      (max, t) => (t.timestampSec !== null && (max === null || t.timestampSec > max) ? t.timestampSec : max),
      null
    );
    return lastTs;
  }

  let total = Math.max(0, startOffsetSeconds);
  tracks.forEach((t, idx) => {
    const dur = t.durationSec && t.durationSec > 0 ? t.durationSec : 180;
    if (idx === tracks.length - 1) total += dur;
    else total += Math.max(15, dur - overlapSeconds);
  });
  return total;
}
