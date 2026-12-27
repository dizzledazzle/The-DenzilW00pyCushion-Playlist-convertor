import { ParseResult, SourceFormat, Track, XmlPlaylistOption } from '../types/playlist';

let idCounter = 0;

export function createTrackId(): string {
  idCounter += 1;
  return `trk_${Date.now().toString(36)}_${idCounter}`;
}

/**
 * Decodes an uploaded file's ArrayBuffer accurately.
 * Rekordbox exports .txt playlists as UTF-16LE (with FF FE BOM) by default.
 */
export function decodeFileBuffer(buffer: ArrayBuffer): { text: string; encoding: string } {
  const bytes = new Uint8Array(buffer);

  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const decoder = new TextDecoder('utf-16le');
    return { text: decoder.decode(bytes.subarray(2)), encoding: 'UTF-16LE' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const decoder = new TextDecoder('utf-16be');
    return { text: decoder.decode(bytes.subarray(2)), encoding: 'UTF-16BE' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const decoder = new TextDecoder('utf-8');
    return { text: decoder.decode(bytes.subarray(3)), encoding: 'UTF-8 BOM' };
  }

  // Heuristic for BOM-less UTF-16LE (many alternating 0x00 bytes)
  const sampleLen = Math.min(bytes.length, 200);
  if (sampleLen >= 10) {
    let oddNulls = 0;
    let evenNulls = 0;
    for (let i = 0; i < sampleLen; i++) {
      if (bytes[i] === 0) {
        if (i % 2 === 1) oddNulls++;
        else evenNulls++;
      }
    }
    if (oddNulls > sampleLen * 0.25 && evenNulls < sampleLen * 0.05) {
      return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'UTF-16LE' };
    }
    if (evenNulls > sampleLen * 0.25 && oddNulls < sampleLen * 0.05) {
      return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'UTF-16BE' };
    }
  }

  return { text: new TextDecoder('utf-8').decode(bytes), encoding: 'UTF-8' };
}

/**
 * Parses a duration or timestamp string such as "04:32", "1:04:12", "272", or "04:32:15" (CUE frames).
 */
export function parseTimeToSeconds(raw: string | undefined | null, isCueFrames = false): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^[([<]+|[)\]>]+$/g, '');
  if (!cleaned) return null;

  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    const val = Math.floor(parseFloat(cleaned));
    return Number.isFinite(val) && val >= 0 ? val : null;
  }

  const parts = cleaned.split(':').map((p) => p.trim());
  if (parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;

  if (parts.length === 2) {
    const mins = parseInt(parts[0], 10);
    const secs = Math.floor(parseFloat(parts[1]));
    return mins * 60 + secs;
  }

  if (parts.length === 3) {
    if (isCueFrames) {
      const mins = parseInt(parts[0], 10);
      const secs = parseInt(parts[1], 10);
      const frames = parseInt(parts[2], 10);
      return Math.round(mins * 60 + secs + frames / 75);
    }
    const hrs = parseInt(parts[0], 10);
    const mins = parseInt(parts[1], 10);
    const secs = Math.floor(parseFloat(parts[2]));
    return hrs * 3600 + mins * 60 + secs;
  }

  return null;
}

function stripFilenameFromName(filename?: string): string | undefined {
  if (!filename) return undefined;
  return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || undefined;
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((cell) => cell.trim());
  }
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function splitArtistTitle(raw: string): { artist: string; title: string } {
  const cleaned = raw.trim();
  const separators = [' — ', ' – ', ' - ', ' | '];
  for (const sep of separators) {
    const idx = cleaned.indexOf(sep);
    if (idx > 0 && idx < cleaned.length - sep.length) {
      return {
        artist: cleaned.slice(0, idx).trim(),
        title: cleaned.slice(idx + sep.length).trim(),
      };
    }
  }
  return { artist: '', title: cleaned };
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const candidate of candidates) {
    const idx = normalized.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  for (const candidate of candidates) {
    const idx = normalized.findIndex((h) => h.includes(candidate));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseRekordboxXml(text: string, encoding: string, filename?: string): ParseResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    return {
      tracks: [],
      format: 'rekordbox-xml',
      encoding,
      playlistName: stripFilenameFromName(filename),
      warning: 'Could not parse XML structure. Make sure this is a valid Rekordbox XML export.',
    };
  }

  const trackMap = new Map<string, Track>();
  const collectionNodes = doc.querySelectorAll('COLLECTION > TRACK');
  collectionNodes.forEach((node) => {
    const trackId = node.getAttribute('TrackID') || '';
    const title = node.getAttribute('Name') || '';
    const artist = node.getAttribute('Artist') || '';
    const totalTimeRaw = node.getAttribute('TotalTime');
    const durationSec = totalTimeRaw ? Math.round(parseFloat(totalTimeRaw)) : null;
    const bpmRaw = node.getAttribute('AverageBpm') || '';
    const bpm = bpmRaw && parseFloat(bpmRaw) > 0 ? parseFloat(bpmRaw).toFixed(1).replace(/\.0$/, '') : '';
    const key = node.getAttribute('Tonality') || '';
    const genre = node.getAttribute('Genre') || '';
    const album = node.getAttribute('Album') || '';

    if (!title && !artist) return;

    const track: Track = {
      id: createTrackId(),
      artist: artist.trim(),
      title: title.trim(),
      durationSec: durationSec && Number.isFinite(durationSec) ? durationSec : null,
      timestampSec: null,
      bpm,
      key: key.trim(),
      genre: genre.trim(),
      album: album.trim(),
    };

    if (trackId) {
      trackMap.set(trackId, track);
    }
  });

  const xmlPlaylists: XmlPlaylistOption[] = [];

  const walkNode = (node: Element, parentPath: string[]) => {
    const type = node.getAttribute('Type');
    const name = node.getAttribute('Name') || 'Untitled Playlist';

    if (type === '1') {
      const playlistTracks: Track[] = [];
      node.querySelectorAll(':scope > TRACK').forEach((ref) => {
        const key = ref.getAttribute('Key');
        if (key && trackMap.has(key)) {
          const base = trackMap.get(key)!;
          playlistTracks.push({ ...base, id: createTrackId() });
        }
      });

      const fullPath = [...parentPath, name].filter((p) => p !== 'ROOT').join(' / ');
      if (playlistTracks.length > 0) {
        xmlPlaylists.push({
          id: `pl_${xmlPlaylists.length}_${name}`,
          name,
          path: fullPath || name,
          trackCount: playlistTracks.length,
          tracks: playlistTracks,
        });
      }
      return;
    }

    const nextPath = name === 'ROOT' ? parentPath : [...parentPath, name];
    node.querySelectorAll(':scope > NODE').forEach((child) => walkNode(child, nextPath));
  };

  const rootNode = doc.querySelector('PLAYLISTS > NODE');
  if (rootNode) {
    walkNode(rootNode, []);
  }

  const allCollectionTracks = Array.from(trackMap.values()).map((t) => ({ ...t, id: createTrackId() }));
  if (allCollectionTracks.length > 0) {
    xmlPlaylists.push({
      id: 'pl_all_collection',
      name: 'All Collection Tracks',
      path: 'Entire Collection',
      trackCount: allCollectionTracks.length,
      tracks: allCollectionTracks,
    });
  }

  const defaultPlaylist = xmlPlaylists[0];
  return {
    tracks: defaultPlaylist ? defaultPlaylist.tracks : [],
    format: 'rekordbox-xml',
    encoding,
    playlistName:
      defaultPlaylist && defaultPlaylist.id !== 'pl_all_collection'
        ? defaultPlaylist.name
        : stripFilenameFromName(filename),
    xmlPlaylists: xmlPlaylists.length > 0 ? xmlPlaylists : undefined,
    warning:
      xmlPlaylists.length === 0 && allCollectionTracks.length === 0
        ? 'No tracks were found in this XML file.'
        : undefined,
  };
}

function parseCueSheet(text: string, encoding: string, filename?: string): ParseResult {
  const lines = text.split(/\r?\n/);
  const tracks: Track[] = [];
  let mixArtist = '';
  let playlistName = stripFilenameFromName(filename) || '';
  let inTrack = false;
  let current: Partial<Track> = {};

  const pushCurrent = () => {
    if (current.title || current.artist) {
      tracks.push({
        id: createTrackId(),
        artist: (current.artist || '').trim(),
        title: (current.title || '').trim(),
        durationSec: null,
        timestampSec: current.timestampSec ?? null,
        bpm: '',
        key: '',
        genre: '',
        album: '',
      });
    }
    current = {};
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^TRACK\s+\d+/i.test(line)) {
      if (inTrack) pushCurrent();
      inTrack = true;
      continue;
    }

    const titleMatch = line.match(/^TITLE\s+"?(.+?)"?$/i);
    if (titleMatch) {
      if (inTrack) current.title = titleMatch[1].trim();
      else playlistName = titleMatch[1].trim();
      continue;
    }

    const performerMatch = line.match(/^PERFORMER\s+"?(.+?)"?$/i);
    if (performerMatch) {
      if (inTrack) current.artist = performerMatch[1].trim();
      else mixArtist = performerMatch[1].trim();
      continue;
    }

    const indexMatch = line.match(/^INDEX\s+01\s+(\d+:\d+:\d+)/i);
    if (indexMatch && inTrack) {
      current.timestampSec = parseTimeToSeconds(indexMatch[1], true);
      continue;
    }
  }

  if (inTrack) pushCurrent();

  // Compute approximate track durations from consecutive cue timestamps
  for (let i = 0; i < tracks.length - 1; i++) {
    const a = tracks[i].timestampSec;
    const b = tracks[i + 1].timestampSec;
    if (a !== null && b !== null && b >= a) {
      tracks[i].durationSec = b - a;
    }
  }

  return {
    tracks,
    format: 'cue',
    encoding,
    playlistName: playlistName || undefined,
    mixArtist: mixArtist || undefined,
  };
}

function parseM3u(text: string, encoding: string, filename?: string): ParseResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tracks: Track[] = [];
  let pendingDuration: number | null = null;
  let pendingInfo: string | null = null;

  for (const line of lines) {
    if (line.startsWith('#EXTINF:')) {
      const rest = line.slice(8);
      const commaIdx = rest.indexOf(',');
      if (commaIdx !== -1) {
        const durVal = parseInt(rest.slice(0, commaIdx), 10);
        pendingDuration = Number.isFinite(durVal) && durVal > 0 ? durVal : null;
        pendingInfo = rest.slice(commaIdx + 1).trim();
      }
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    const displayText =
      pendingInfo ||
      line
        .split(/[/\\]/)
        .pop()
        ?.replace(/\.[^.]+$/, '') ||
      line;

    const { artist, title } = splitArtistTitle(displayText);
    tracks.push({
      id: createTrackId(),
      artist,
      title,
      durationSec: pendingDuration,
      timestampSec: null,
      bpm: '',
      key: '',
      genre: '',
      album: '',
    });

    pendingDuration = null;
    pendingInfo = null;
  }

  return {
    tracks,
    format: 'm3u',
    encoding,
    playlistName: stripFilenameFromName(filename),
  };
}

function parseDelimitedTable(
  text: string,
  delimiter: string,
  format: SourceFormat,
  encoding: string,
  filename?: string
): ParseResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { tracks: [], format, encoding, playlistName: stripFilenameFromName(filename) };
  }

  const headerCells = parseDelimitedLine(lines[0], delimiter);
  const titleIdx = findColumnIndex(headerCells, ['tracktitle', 'title', 'name', 'track']);
  const artistIdx = findColumnIndex(headerCells, ['artist', 'performer', 'artists']);
  const timeIdx = findColumnIndex(headerCells, ['time', 'duration', 'length', 'totaltime']);
  const timestampIdx = findColumnIndex(headerCells, ['timestamp', 'starttime', 'cue', 'position', 'playedat']);
  const bpmIdx = findColumnIndex(headerCells, ['bpm', 'tempo', 'averagebpm']);
  const keyIdx = findColumnIndex(headerCells, ['key', 'tonality', 'initialkey']);
  const genreIdx = findColumnIndex(headerCells, ['genre']);
  const albumIdx = findColumnIndex(headerCells, ['album', 'release']);

  const looksLikeHeader = titleIdx !== -1 || artistIdx !== -1;
  const startRow = looksLikeHeader ? 1 : 0;

  const tracks: Track[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cells = parseDelimitedLine(lines[i], delimiter);
    if (cells.length === 0 || cells.every((c) => !c)) continue;

    let artist = '';
    let title = '';
    let durationSec: number | null = null;
    let timestampSec: number | null = null;
    let bpm = '';
    let key = '';
    let genre = '';
    let album = '';

    if (looksLikeHeader) {
      title = titleIdx !== -1 ? cells[titleIdx] || '' : '';
      artist = artistIdx !== -1 ? cells[artistIdx] || '' : '';
      durationSec = timeIdx !== -1 ? parseTimeToSeconds(cells[timeIdx]) : null;
      timestampSec = timestampIdx !== -1 ? parseTimeToSeconds(cells[timestampIdx]) : null;
      bpm = bpmIdx !== -1 ? cells[bpmIdx] || '' : '';
      key = keyIdx !== -1 ? cells[keyIdx] || '' : '';
      genre = genreIdx !== -1 ? cells[genreIdx] || '' : '';
      album = albumIdx !== -1 ? cells[albumIdx] || '' : '';
    } else {
      // No header: guess from columns
      const nonEmpty = cells.filter(Boolean);
      if (nonEmpty.length === 1) {
        const split = splitArtistTitle(nonEmpty[0]);
        artist = split.artist;
        title = split.title;
      } else if (nonEmpty.length >= 2) {
        // Check if first column is just a track index number
        const offset = /^\d+$/.test(nonEmpty[0]) && nonEmpty.length >= 3 ? 1 : 0;
        const first = nonEmpty[offset] || '';
        const second = nonEmpty[offset + 1] || '';
        // Rekordbox default order without header: Title, Artist
        title = first;
        artist = second;
      }
    }

    if (!title && !artist) continue;
    if (bpm && /^\d+(\.\d+)?$/.test(bpm)) {
      bpm = parseFloat(bpm).toFixed(1).replace(/\.0$/, '');
    }

    tracks.push({
      id: createTrackId(),
      artist: artist.trim(),
      title: title.trim(),
      durationSec,
      timestampSec,
      bpm,
      key: key.trim(),
      genre: genre.trim(),
      album: album.trim(),
    });
  }

  return {
    tracks,
    format,
    encoding,
    playlistName: stripFilenameFromName(filename),
  };
}

function parsePlainText(text: string, encoding: string, filename?: string): ParseResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tracks: Track[] = [];

  for (let line of lines) {
    let timestampSec: number | null = null;

    // Extract leading timestamp like [01:23], (01:23:45), 00:00, 12:34 -
    const tsMatch = line.match(/^[\[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*[-–—|]?\s*(.+)$/);
    if (tsMatch) {
      timestampSec = parseTimeToSeconds(tsMatch[1]);
      line = tsMatch[2].trim();
    }

    // Strip leading index numbers like "01. ", "1) ", "01 - "
    line = line.replace(/^\d{1,3}\s*[.)]\s+/, '').trim();

    const { artist, title } = splitArtistTitle(line);
    if (!title && !artist) continue;

    tracks.push({
      id: createTrackId(),
      artist,
      title,
      durationSec: null,
      timestampSec,
      bpm: '',
      key: '',
      genre: '',
      album: '',
    });
  }

  return {
    tracks,
    format: 'text',
    encoding,
    playlistName: stripFilenameFromName(filename),
  };
}

/**
 * Automatically detects the input playlist format and parses it into normalized Track objects.
 */
export function parsePlaylistContent(
  rawText: string,
  options?: { filename?: string; encoding?: string }
): ParseResult {
  const text = rawText.replace(/\u0000/g, '').trim();
  const encoding = options?.encoding || 'UTF-8';
  const filename = options?.filename;
  const ext = filename?.split('.').pop()?.toLowerCase();

  if (!text) {
    return { tracks: [], format: 'text', encoding, playlistName: stripFilenameFromName(filename) };
  }

  // XML detection
  if (ext === 'xml' || (text.startsWith('<?xml') && text.includes('DJ_PLAYLISTS')) || text.includes('<COLLECTION')) {
    return parseRekordboxXml(text, encoding, filename);
  }

  // CUE sheet detection
  if (ext === 'cue' || (/^\s*(PERFORMER|TITLE|FILE|REM\s)/im.test(text) && /INDEX\s+01\s+\d+:\d+:\d+/i.test(text))) {
    return parseCueSheet(text, encoding, filename);
  }

  // M3U / M3U8 detection
  if (ext === 'm3u' || ext === 'm3u8' || text.startsWith('#EXTM3U') || text.includes('#EXTINF:')) {
    return parseM3u(text, encoding, filename);
  }

  const firstLine = text.split(/\r?\n/)[0] || '';

  // Rekordbox tab-separated TXT detection
  if (firstLine.includes('\t')) {
    const isRekordboxHeader =
      /track\s*title/i.test(firstLine) ||
      (/title/i.test(firstLine) && /artist/i.test(firstLine)) ||
      (ext === 'txt' && firstLine.split('\t').length >= 3);
    return parseDelimitedTable(
      text,
      '\t',
      isRekordboxHeader ? 'rekordbox-txt' : 'csv',
      encoding,
      filename
    );
  }

  // CSV / semicolon CSV detection
  if (ext === 'csv' || (firstLine.includes(',') && /artist/i.test(firstLine) && /title|name|track/i.test(firstLine))) {
    return parseDelimitedTable(text, ',', 'csv', encoding, filename);
  }
  if (firstLine.includes(';') && /artist/i.test(firstLine) && /title|name|track/i.test(firstLine)) {
    return parseDelimitedTable(text, ';', 'csv', encoding, filename);
  }

  // Fallback plain text lines
  return parsePlainText(text, encoding, filename);
}

export function getSampleParseResult(): ParseResult {
  const tracks: Track[] = [
    {
      id: createTrackId(),
      artist: 'Bicep',
      title: 'Glue (Original Mix)',
      durationSec: 269,
      timestampSec: 0,
      bpm: '130',
      key: 'Gm',
      genre: 'Breakbeat',
      album: 'Bicep',
    },
    {
      id: createTrackId(),
      artist: 'Peggy Gou',
      title: 'Starry Night [PG004]',
      durationSec: 244,
      timestampSec: null,
      bpm: '124',
      key: 'Am',
      genre: 'House',
      album: 'Moment EP',
    },
    {
      id: createTrackId(),
      artist: 'Fred again..',
      title: 'Delilah (pull me out of this) (Extended Mix)',
      durationSec: 251,
      timestampSec: null,
      bpm: '134',
      key: 'Dm',
      genre: 'UK Garage',
      album: 'Actual Life 3',
    },
    {
      id: createTrackId(),
      artist: 'Disclosure',
      title: 'Latch feat. Sam Smith (Clean)',
      durationSec: 255,
      timestampSec: null,
      bpm: '122',
      key: 'C#m',
      genre: 'Deep House',
      album: 'Settle',
    },
    {
      id: createTrackId(),
      artist: 'Kaytranada',
      title: '10% feat. Kali Uchis',
      durationSec: 186,
      timestampSec: null,
      bpm: '108',
      key: 'Fm',
      genre: 'Nu-Disco',
      album: 'BUBBA',
    },
    {
      id: createTrackId(),
      artist: 'Overmono',
      title: 'So U Kno.mp3',
      durationSec: 277,
      timestampSec: null,
      bpm: '132',
      key: 'Em',
      genre: 'UK Bass',
      album: 'So U Kno',
    },
    {
      id: createTrackId(),
      artist: 'Kerri Chandler',
      title: 'Rain (Original Mix)',
      durationSec: 342,
      timestampSec: null,
      bpm: '124',
      key: 'Bbm',
      genre: 'Deep House',
      album: 'Atmosphere EP',
    },
    {
      id: createTrackId(),
      artist: 'Romy & Fred again..',
      title: 'Strong (Radio Edit)',
      durationSec: 229,
      timestampSec: null,
      bpm: '132',
      key: 'F#m',
      genre: 'House',
      album: 'Mid Air',
    },
    {
      id: createTrackId(),
      artist: 'Four Tet',
      title: 'Looking at Your Pager',
      durationSec: 263,
      timestampSec: null,
      bpm: '128',
      key: 'Cm',
      genre: 'Electronic',
      album: 'Three',
    },
    {
      id: createTrackId(),
      artist: 'Mall Grab',
      title: 'Liverpool Street In The Rain',
      durationSec: 298,
      timestampSec: null,
      bpm: '130',
      key: 'Abm',
      genre: 'Lo-Fi House',
      album: 'How The Dogs Chill',
    },
  ];

  return {
    tracks,
    format: 'sample',
    encoding: 'Sample',
    playlistName: 'Late Night Rooftop Session Vol. 4',
    mixArtist: 'TheDizzle',
  };
}

export function getFormatLabel(format: SourceFormat): string {
  switch (format) {
    case 'rekordbox-txt':
      return 'Rekordbox TXT';
    case 'rekordbox-xml':
      return 'Rekordbox XML';
    case 'cue':
      return 'CUE Sheet';
    case 'm3u':
      return 'M3U Playlist';
    case 'csv':
      return 'CSV Table';
    case 'sample':
      return 'Sample Playlist';
    case 'text':
    default:
      return 'Plain Text';
  }
}
