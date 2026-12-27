import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, Moon, Sun, Trash2, X } from 'lucide-react';
import { DropZone } from './components/DropZone';
import { ExportGuide } from './components/ExportGuide';
import { OutputPanel } from './components/OutputPanel';
import { SavedSetsView } from './components/SavedSetsView';
import { TimestampStudio } from './components/TimestampStudio';
import { TrackTable } from './components/TrackTable';
import {
  CleanupOptions,
  FormatOptions,
  SavedSet,
  SourceFormat,
  Track,
  XmlPlaylistOption,
} from './types/playlist';
import {
  DEFAULT_CLEANUP_OPTIONS,
  DEFAULT_FORMAT_OPTIONS,
  computeTrackTimestamps,
  formatOutput,
  formatSeconds,
  getTotalEstimatedDuration,
  slugifyFilename,
} from './utils/formatter';
import {
  createTrackId,
  decodeFileBuffer,
  getFormatLabel,
  getSampleParseResult,
  parsePlaylistContent,
} from './utils/parser';

type ActiveTab = 'converter' | 'timestamps' | 'saved' | 'guide';

const STORAGE_SAVED_KEY = 'thedizzlerecordbox_saved_sets_v1';
const STORAGE_THEME_KEY = 'thedizzlerecordbox_theme_v1';
const STORAGE_DRAFT_KEY = 'thedizzlerecordbox_draft_v1';

interface DraftState {
  tracks: Track[];
  originalTracks: Track[];
  sourceFormat: SourceFormat | null;
  sourceEncoding: string;
  mixTitle: string;
  mixArtist: string;
  cleanup: CleanupOptions;
  options: FormatOptions;
}

function loadSavedSets(): SavedSet[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadDraft(): DraftState | null {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.tracks) && parsed.tracks.length > 0) {
      return parsed as DraftState;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const headerFileInputRef = useRef<HTMLInputElement>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_THEME_KEY);
      if (stored === 'light') return false;
      if (stored === 'dark') return true;
    } catch {
      // ignore storage errors
    }
    return true;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('converter');

  const initialDraft = useMemo(() => loadDraft(), []);
  const [tracks, setTracks] = useState<Track[]>(initialDraft?.tracks ?? []);
  const [originalTracks, setOriginalTracks] = useState<Track[]>(
    initialDraft?.originalTracks ?? []
  );
  const [sourceFormat, setSourceFormat] = useState<SourceFormat | null>(
    initialDraft?.sourceFormat ?? null
  );
  const [sourceEncoding, setSourceEncoding] = useState<string>(
    initialDraft?.sourceEncoding ?? ''
  );
  const [xmlPlaylists, setXmlPlaylists] = useState<XmlPlaylistOption[] | null>(null);
  const [selectedXmlPlaylistId, setSelectedXmlPlaylistId] = useState<string>('');
  const [mixTitle, setMixTitle] = useState<string>(initialDraft?.mixTitle ?? '');
  const [mixArtist, setMixArtist] = useState<string>(initialDraft?.mixArtist ?? 'TheDizzle');
  const [cleanup, setCleanup] = useState<CleanupOptions>(
    initialDraft?.cleanup ?? DEFAULT_CLEANUP_OPTIONS
  );
  const [options, setOptions] = useState<FormatOptions>(
    initialDraft?.options ?? DEFAULT_FORMAT_OPTIONS
  );
  const [savedSets, setSavedSets] = useState<SavedSet[]>(() => loadSavedSets());
  const [notice, setNotice] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [windowDragging, setWindowDragging] = useState(false);

  // Sync dark mode class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Persist current draft playlist
  useEffect(() => {
    try {
      if (tracks.length === 0) {
        localStorage.removeItem(STORAGE_DRAFT_KEY);
        return;
      }
      const draft: DraftState = {
        tracks,
        originalTracks,
        sourceFormat,
        sourceEncoding,
        mixTitle,
        mixArtist,
        cleanup,
        options,
      };
      localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota errors
    }
  }, [tracks, originalTracks, sourceFormat, sourceEncoding, mixTitle, mixArtist, cleanup, options]);

  // Persist saved sets
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedSets));
    } catch {
      // ignore quota errors
    }
  }, [savedSets]);

  const applyParseResult = (
    result: ReturnType<typeof parsePlaylistContent>,
    fallbackTitle?: string
  ) => {
    if (result.warning && result.tracks.length === 0) {
      setNotice({ type: 'error', message: result.warning });
      return;
    }

    if (result.tracks.length === 0) {
      setNotice({
        type: 'error',
        message: 'No tracks were detected in that input. Check that it contains Artist and Title rows.',
      });
      return;
    }

    const cloned = result.tracks.map((t) => ({ ...t }));
    setTracks(cloned);
    setOriginalTracks(cloned.map((t) => ({ ...t })));
    setSourceFormat(result.format);
    setSourceEncoding(result.encoding);
    setXmlPlaylists(result.xmlPlaylists ?? null);
    setSelectedXmlPlaylistId(result.xmlPlaylists?.[0]?.id ?? '');

    if (result.playlistName || fallbackTitle) {
      setMixTitle(result.playlistName || fallbackTitle || '');
    }
    if (result.mixArtist) {
      setMixArtist(result.mixArtist);
    }

    setNotice(null);
    setActiveTab('converter');
  };

  const handleFileSelected = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const { text, encoding } = decodeFileBuffer(buffer);
      const result = parsePlaylistContent(text, {
        filename: file.name,
        encoding,
      });
      applyParseResult(result);
    } catch {
      setNotice({
        type: 'error',
        message: 'Could not read that file. Please try exporting it again from Rekordbox.',
      });
    }
  };

  const handlePasteSubmit = (text: string) => {
    const result = parsePlaylistContent(text, { encoding: 'Pasted Text' });
    applyParseResult(result);
  };

  const handleLoadSample = () => {
    const sample = getSampleParseResult();
    applyParseResult(sample);
  };

  const handleSelectXmlPlaylist = (playlistId: string) => {
    if (!xmlPlaylists) return;
    const found = xmlPlaylists.find((p) => p.id === playlistId);
    if (!found) return;
    setSelectedXmlPlaylistId(playlistId);
    const cloned = found.tracks.map((t) => ({ ...t }));
    setTracks(cloned);
    setOriginalTracks(cloned.map((t) => ({ ...t })));
    if (found.id !== 'pl_all_collection') {
      setMixTitle(found.name);
    }
  };

  const handleHeaderFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleUpdateTrack = (id: string, patch: Partial<Track>) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleDeleteTrack = (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMoveTrack = (index: number, direction: 'up' | 'down') => {
    setTracks((prev) => {
      const next = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= next.length) return prev;
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleSwapAll = () => {
    setTracks((prev) =>
      prev.map((t) => ({
        ...t,
        artist: t.title,
        title: t.artist,
      }))
    );
  };

  const handleAddTrack = () => {
    setTracks((prev) => [
      ...prev,
      {
        id: createTrackId(),
        artist: '',
        title: 'New Track',
        durationSec: 210,
        timestampSec: null,
        bpm: '',
        key: '',
        genre: '',
        album: '',
      },
    ]);
  };

  const handleClearManualTimestamps = () => {
    setTracks((prev) => prev.map((t) => ({ ...t, timestampSec: null })));
  };

  const handleRestoreOriginal = () => {
    setTracks(originalTracks.map((t) => ({ ...t })));
  };

  const handleClearPlaylist = () => {
    setTracks([]);
    setOriginalTracks([]);
    setSourceFormat(null);
    setSourceEncoding('');
    setXmlPlaylists(null);
    setSelectedXmlPlaylistId('');
    setMixTitle('');
    setNotice(null);
  };

  const formatted = useMemo(
    () => formatOutput(tracks, cleanup, options, mixTitle, mixArtist),
    [tracks, cleanup, options, mixTitle, mixArtist]
  );

  const computedTimestamps = useMemo(
    () => computeTrackTimestamps(tracks, options.overlapSeconds, options.startOffsetSeconds),
    [tracks, options.overlapSeconds, options.startOffsetSeconds]
  );

  const totalDurationSec = useMemo(
    () => getTotalEstimatedDuration(tracks, options.overlapSeconds, options.startOffsetSeconds),
    [tracks, options.overlapSeconds, options.startOffsetSeconds]
  );

  const canRestore = useMemo(() => {
    if (originalTracks.length === 0) return false;
    return JSON.stringify(tracks) !== JSON.stringify(originalTracks);
  }, [tracks, originalTracks]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
  };

  const handleCopy = async () => {
    if (!formatted.content) return;
    await copyText(formatted.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!formatted.content) return;
    const blob = new Blob([formatted.content], { type: formatted.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyFilename(mixTitle || 'tracklist')}.${formatted.extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveSet = () => {
    if (tracks.length === 0) return;
    const entry: SavedSet = {
      id: `set_${Date.now().toString(36)}`,
      name: mixTitle.trim() || `Mix Set (${tracks.length} tracks)`,
      mixArtist: mixArtist.trim(),
      sourceFormat: sourceFormat || 'text',
      savedAt: new Date().toISOString(),
      tracks: tracks.map((t) => ({ ...t })),
      cleanup: { ...cleanup },
      formatOptions: { ...options },
    };
    setSavedSets((prev) => [entry, ...prev].slice(0, 40));
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleLoadSavedSet = (set: SavedSet) => {
    setTracks(set.tracks.map((t) => ({ ...t })));
    setOriginalTracks(set.tracks.map((t) => ({ ...t })));
    setSourceFormat(set.sourceFormat);
    setSourceEncoding('Saved Set');
    setMixTitle(set.name);
    setMixArtist(set.mixArtist);
    setCleanup({ ...set.cleanup });
    setOptions({ ...set.formatOptions });
    setXmlPlaylists(null);
    setActiveTab('converter');
  };

  const handleCopySavedSet = async (set: SavedSet) => {
    const out = formatOutput(set.tracks, set.cleanup, set.formatOptions, set.name, set.mixArtist);
    await copyText(out.content);
    setNotice({ type: 'info', message: `Copied "${set.name}" to clipboard.` });
    window.setTimeout(() => setNotice(null), 2200);
  };

  const handleDeleteSavedSet = (id: string) => {
    setSavedSets((prev) => prev.filter((s) => s.id !== id));
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'converter', label: 'Converter' },
    { id: 'timestamps', label: 'Timestamp Tool' },
    { id: 'saved', label: 'Saved Sets' },
    { id: 'guide', label: 'Guide' },
  ];

  // Allow dropping a file anywhere on the page when a playlist is already active
  const handleMainDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      if (!windowDragging) setWindowDragging(true);
    }
  };

  const handleMainDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setWindowDragging(false);
    }
  };

  const handleMainDrop = (e: React.DragEvent) => {
    if (e.dataTransfer.files?.length) {
      e.preventDefault();
      setWindowDragging(false);
      void handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F7F7F8] text-[#14161A] dark:bg-[#0D0E11] dark:text-[#F4F4F5] transition-colors duration-150"
      onDragOver={handleMainDragOver}
      onDragLeave={handleMainDragLeave}
      onDrop={handleMainDrop}
    >
      {/* Hidden global file input for header CTA */}
      <input
        ref={headerFileInputRef}
        type="file"
        accept=".txt,.xml,.cue,.m3u,.m3u8,.csv,.tsv"
        onChange={handleHeaderFileChange}
        className="hidden"
      />

      {/* Top Navigation Bar — strictly 3 zones */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800/90 bg-white/90 dark:bg-[#0D0E11]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('converter')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer truncate max-w-[230px] sm:max-w-none"
          >
            TheDizzleRekordbox Playlist convertor
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-orange-500 text-zinc-900 dark:text-zinc-50'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => headerFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
            >
              <FileUp className="w-4 h-4" />
              Import File
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Navigation (below sticky header, non-sticky to respect mobile sticky height cap) */}
      <div className="md:hidden border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0D0E11] px-4 overflow-x-auto">
        <div className="flex items-center gap-5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-orange-500 text-zinc-900 dark:text-zinc-50'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Workspace Context Row (Title + Theme Switch + Reset) */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 [text-wrap:balance]">
              {activeTab === 'converter' && 'Rekordbox to Mixcloud Converter'}
              {activeTab === 'timestamps' && 'Live Timestamp Marker'}
              {activeTab === 'saved' && 'Saved Tracklists'}
              {activeTab === 'guide' && 'Export & Format Guide'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
              {tracks.length > 0 && activeTab === 'converter' ? (
                <>
                  {sourceFormat ? getFormatLabel(sourceFormat) : 'Playlist'}
                  {sourceEncoding ? (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {sourceEncoding}
                    </>
                  ) : null}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                  {totalDurationSec !== null ? (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      Est. {formatSeconds(totalDurationSec, totalDurationSec >= 3600 ? 'hh:mm:ss' : 'mm:ss')}
                    </>
                  ) : null}
                </>
              ) : (
                'Private, browser-based playlist conversion for DJs'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tracks.length > 0 && activeTab === 'converter' && (
              <button
                type="button"
                onClick={handleClearPlaylist}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-white dark:hover:bg-[#14161A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Playlist
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>

        {/* Inline Notice / Error Banner */}
        {notice && (
          <div
            role="alert"
            className={`mb-5 px-4 py-3 rounded-lg border flex items-center justify-between gap-3 text-sm ${
              notice.type === 'error'
                ? 'border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200'
                : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#14161A] text-zinc-800 dark:text-zinc-200'
            }`}
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active View */}
        {activeTab === 'converter' && (
          <>
            {tracks.length === 0 ? (
              <div className="space-y-8">
                <DropZone
                  onFileSelected={handleFileSelected}
                  onPasteSubmit={handlePasteSubmit}
                  onLoadSample={handleLoadSample}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">
                      Handles Rekordbox Encoding
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      Automatically decodes UTF-16LE tab-separated .txt exports and full .xml collections with nested playlist selection.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">
                      Smart Tracklist Cleanup
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      Strip file extensions, catalog codes, leading numbers, and &ldquo;Original Mix&rdquo; tags without altering your original source file.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">
                      Ready for Every Platform
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      Switch instantly between Mixcloud, YouTube Chapters, SoundCloud, downloadable CUE sheets, CSV spreadsheets, or plain text.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* XML Playlist Picker if multiple playlists detected */}
                {xmlPlaylists && xmlPlaylists.length > 1 && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <label
                      htmlFor="xml-playlist-select"
                      className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Multiple playlists found in Rekordbox XML
                    </label>
                    <select
                      id="xml-playlist-select"
                      value={selectedXmlPlaylistId}
                      onChange={(e) => handleSelectXmlPlaylist(e.target.value)}
                      className="min-w-[240px] max-w-full px-3 py-1.5 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    >
                      {xmlPlaylists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.path} ({pl.trackCount})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Main 2-Column Converter Workbench */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 space-y-5">
                    <TrackTable
                      tracks={tracks}
                      computedTimestamps={computedTimestamps}
                      timestampStyle={options.timestampStyle}
                      canRestore={canRestore}
                      onUpdateTrack={handleUpdateTrack}
                      onDeleteTrack={handleDeleteTrack}
                      onMoveTrack={handleMoveTrack}
                      onSwapAll={handleSwapAll}
                      onAddTrack={handleAddTrack}
                      onClearManualTimestamps={handleClearManualTimestamps}
                      onRestoreOriginal={handleRestoreOriginal}
                    />

                    <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-transparent px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>Drop another file anywhere to replace this tracklist, or fine-tune drop times live.</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('timestamps')}
                        className="font-medium text-orange-600 dark:text-orange-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Open Timestamp Tool
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5 lg:sticky lg:top-20">
                    <OutputPanel
                      outputContent={formatted.content}
                      outputExtension={formatted.extension}
                      outputTrackCount={formatted.trackCount}
                      duplicateCount={formatted.duplicateCount}
                      mixTitle={mixTitle}
                      mixArtist={mixArtist}
                      cleanup={cleanup}
                      options={options}
                      onMixTitleChange={setMixTitle}
                      onMixArtistChange={setMixArtist}
                      onCleanupChange={(patch) => setCleanup((prev) => ({ ...prev, ...patch }))}
                      onOptionsChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
                      onCopy={handleCopy}
                      onDownload={handleDownload}
                      onSaveSet={handleSaveSet}
                      copied={copied}
                      savedFeedback={savedFeedback}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'timestamps' && (
          <TimestampStudio
            tracks={tracks}
            onSetTimestamp={(trackId, seconds) =>
              handleUpdateTrack(trackId, { timestampSec: seconds })
            }
            onClearAllTimestamps={handleClearManualTimestamps}
            onGoToConverter={() => setActiveTab('converter')}
          />
        )}

        {activeTab === 'saved' && (
          <SavedSetsView
            sets={savedSets}
            onLoadSet={handleLoadSavedSet}
            onCopySet={handleCopySavedSet}
            onDeleteSet={handleDeleteSavedSet}
            onGoToConverter={() => setActiveTab('converter')}
          />
        )}

        {activeTab === 'guide' && <ExportGuide />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 py-5 px-4 sm:px-6 lg:px-8 mt-auto">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>TheDizzleRekordbox Playlist convertor</span>
          <span>All playlist parsing and audio scrubbing stays locally in your browser.</span>
        </div>
      </footer>

      {/* Window Drag-Drop Overlay */}
      {windowDragging && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="rounded-xl border-2 border-dashed border-orange-500 bg-white dark:bg-[#14161A] px-10 py-8 text-center">
            <p className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-50">
              Drop file to import playlist
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Supports .txt, .xml, .cue, .m3u, .csv, and .tsv
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
