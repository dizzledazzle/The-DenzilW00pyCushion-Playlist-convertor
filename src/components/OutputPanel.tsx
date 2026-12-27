import { useState } from 'react';
import { Bookmark, Check, Copy, Download, SlidersHorizontal } from 'lucide-react';
import { CleanupOptions, FormatOptions, OutputFormat, SeparatorStyle, TimestampStyle } from '../types/playlist';

interface OutputPanelProps {
  outputContent: string;
  outputExtension: string;
  outputTrackCount: number;
  duplicateCount: number;
  mixTitle: string;
  mixArtist: string;
  cleanup: CleanupOptions;
  options: FormatOptions;
  onMixTitleChange: (val: string) => void;
  onMixArtistChange: (val: string) => void;
  onCleanupChange: (patch: Partial<CleanupOptions>) => void;
  onOptionsChange: (patch: Partial<FormatOptions>) => void;
  onCopy: () => void;
  onDownload: () => void;
  onSaveSet: () => void;
  copied: boolean;
  savedFeedback: boolean;
}

const FORMAT_TABS: { id: OutputFormat; label: string }[] = [
  { id: 'mixcloud', label: 'Mixcloud' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'soundcloud', label: 'SoundCloud' },
  { id: 'cue', label: 'CUE' },
  { id: 'csv', label: 'CSV' },
  { id: 'plain', label: 'Text' },
];

const SEPARATORS: { value: SeparatorStyle; label: string }[] = [
  { value: ' - ', label: 'Hyphen ( - )' },
  { value: ' — ', label: 'Em Dash ( — )' },
  { value: ' | ', label: 'Pipe ( | )' },
  { value: ' · ', label: 'Dot ( · )' },
];

export function OutputPanel({
  outputContent,
  outputExtension,
  outputTrackCount,
  duplicateCount,
  mixTitle,
  mixArtist,
  cleanup,
  options,
  onMixTitleChange,
  onMixArtistChange,
  onCleanupChange,
  onOptionsChange,
  onCopy,
  onDownload,
  onSaveSet,
  copied,
  savedFeedback,
}: OutputPanelProps) {
  const [showCleanup, setShowCleanup] = useState(true);
  const charCount = outputContent.length;
  const isTextFormat = options.format !== 'cue' && options.format !== 'csv';

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] flex flex-col">
      {/* Header & Format Selector */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Formatted Output
          </h3>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
            {outputTrackCount} {outputTrackCount === 1 ? 'track' : 'tracks'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {charCount.toLocaleString()} chars
            {duplicateCount > 0 ? (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                {duplicateCount} removed
              </>
            ) : null}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Output format"
          className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#0D0E11]"
        >
          {FORMAT_TABS.map((tab) => {
            const active = options.format === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onOptionsChange({ format: tab.id })}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#1F2229] text-zinc-900 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Output Preview */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800">
        <textarea
          readOnly
          value={outputContent}
          rows={11}
          aria-label="Converted tracklist output"
          placeholder="Your formatted tracklist will appear here..."
          className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0D0E11] px-3.5 py-3 text-xs leading-relaxed font-mono tabular-nums text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500 resize-y"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopy}
            disabled={!outputContent}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Tracklist'}
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={!outputContent}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download .{outputExtension}
          </button>

          <button
            type="button"
            onClick={onSaveSet}
            disabled={!outputContent}
            title="Save this converted set to local history"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedFeedback ? <Check className="w-4 h-4 text-emerald-500" /> : <Bookmark className="w-4 h-4" />}
            {savedFeedback ? 'Saved' : 'Save'}
          </button>
        </div>

        {options.format === 'youtube' && (
          <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            YouTube chapters automatically start at 00:00 on the first track so chapter markers activate on upload.
          </p>
        )}
        {options.format === 'mixcloud' && (
          <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            Paste straight into Mixcloud&apos;s tracklist editor. Timestamps populate seekable track markers.
          </p>
        )}
      </div>

      {/* Mix Details & Format Settings */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="mix-title" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Mix Title
            </label>
            <input
              id="mix-title"
              type="text"
              value={mixTitle}
              onChange={(e) => onMixTitleChange(e.target.value)}
              placeholder="e.g. Friday Night Mix Vol. 1"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500"
            />
          </div>
          <div>
            <label htmlFor="mix-artist" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              DJ / Host Name
            </label>
            <input
              id="mix-artist"
              type="text"
              value={mixArtist}
              onChange={(e) => onMixArtistChange(e.target.value)}
              placeholder="e.g. TheDizzle"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {options.format === 'cue' && (
          <div>
            <label htmlFor="cue-filename" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Referenced Audio Filename
            </label>
            <input
              id="cue-filename"
              type="text"
              value={options.cueAudioFilename}
              onChange={(e) => onOptionsChange({ cueAudioFilename: e.target.value })}
              placeholder="mix.mp3"
              className="w-full px-3 py-1.5 text-sm font-mono rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            />
          </div>
        )}

        {/* Timestamp Timing Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="overlap-sec" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Blend Overlap (s)
            </label>
            <input
              id="overlap-sec"
              type="number"
              min={0}
              max={180}
              value={options.overlapSeconds}
              onChange={(e) =>
                onOptionsChange({ overlapSeconds: Math.max(0, parseInt(e.target.value || '0', 10)) })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label htmlFor="offset-sec" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Start Offset (s)
            </label>
            <input
              id="offset-sec"
              type="number"
              min={0}
              max={3600}
              value={options.startOffsetSeconds}
              onChange={(e) =>
                onOptionsChange({
                  startOffsetSeconds: Math.max(0, parseInt(e.target.value || '0', 10)),
                })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="ts-style" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Time Format
            </label>
            <select
              id="ts-style"
              value={options.timestampStyle}
              onChange={(e) => onOptionsChange({ timestampStyle: e.target.value as TimestampStyle })}
              className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            >
              <option value="auto">Auto</option>
              <option value="mm:ss">MM:SS</option>
              <option value="hh:mm:ss">HH:MM:SS</option>
            </select>
          </div>
        </div>

        {isTextFormat && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="separator-style" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Separator
                </label>
                <select
                  id="separator-style"
                  value={options.separator}
                  onChange={(e) => onOptionsChange({ separator: e.target.value as SeparatorStyle })}
                  className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                >
                  {SEPARATORS.map((sep) => (
                    <option key={sep.value} value={sep.value}>
                      {sep.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="field-order" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Field Order
                </label>
                <select
                  id="field-order"
                  value={options.titleFirst ? 'title-first' : 'artist-first'}
                  onChange={(e) => onOptionsChange({ titleFirst: e.target.value === 'title-first' })}
                  className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                >
                  <option value="artist-first">Artist - Title</option>
                  <option value="title-first">Title - Artist</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
              <ToggleCheckbox
                label="Include timestamps"
                checked={options.includeTimestamps}
                onChange={(checked) => onOptionsChange({ includeTimestamps: checked })}
              />
              <ToggleCheckbox
                label="Number tracks (1.)"
                checked={options.includeNumbers}
                onChange={(checked) => onOptionsChange({ includeNumbers: checked })}
              />
              <ToggleCheckbox
                label="Append BPM & Key"
                checked={options.includeBpmKey}
                onChange={(checked) => onOptionsChange({ includeBpmKey: checked })}
              />
              <ToggleCheckbox
                label="Add title header"
                checked={options.includeHeader}
                onChange={(checked) => onOptionsChange({ includeHeader: checked })}
              />
            </div>
          </>
        )}
      </div>

      {/* Cleanup Pipeline */}
      <div className="p-4">
        <button
          type="button"
          onClick={() => setShowCleanup((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
            Tracklist Cleanup Rules
          </span>
          <span className="text-zinc-500 dark:text-zinc-400 font-normal">
            {showCleanup ? 'Hide' : 'Show'}
          </span>
        </button>

        {showCleanup && (
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
            <ToggleCheckbox
              label="Strip file extensions (.mp3)"
              checked={cleanup.stripExtensions}
              onChange={(checked) => onCleanupChange({ stripExtensions: checked })}
            />
            <ToggleCheckbox
              label="Remove &quot;Original Mix&quot;"
              checked={cleanup.stripOriginalMix}
              onChange={(checked) => onCleanupChange({ stripOriginalMix: checked })}
            />
            <ToggleCheckbox
              label="Strip catalog tags [XYZ04]"
              checked={cleanup.stripCatalogTags}
              onChange={(checked) => onCleanupChange({ stripCatalogTags: checked })}
            />
            <ToggleCheckbox
              label="Strip track numbers (01.)"
              checked={cleanup.stripLeadingNumbers}
              onChange={(checked) => onCleanupChange({ stripLeadingNumbers: checked })}
            />
            <ToggleCheckbox
              label="Strip Clean / Extended / Radio"
              checked={cleanup.stripEditTags}
              onChange={(checked) => onCleanupChange({ stripEditTags: checked })}
            />
            <ToggleCheckbox
              label="Replace underscores with spaces"
              checked={cleanup.cleanUnderscores}
              onChange={(checked) => onCleanupChange({ cleanUnderscores: checked })}
            />
            <ToggleCheckbox
              label="Convert to Title Case"
              checked={cleanup.titleCase}
              onChange={(checked) => onCleanupChange({ titleCase: checked })}
            />
            <ToggleCheckbox
              label="Remove duplicate tracks"
              checked={cleanup.deduplicate}
              onChange={(checked) => onCleanupChange({ deduplicate: checked })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ToggleCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none min-h-[26px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded accent-orange-500 border-zinc-300 dark:border-zinc-700 cursor-pointer shrink-0"
      />
      <span className="leading-snug">{label}</span>
    </label>
  );
}
