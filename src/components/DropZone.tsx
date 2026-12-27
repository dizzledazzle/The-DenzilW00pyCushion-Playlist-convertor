import React, { useRef, useState } from 'react';
import { ClipboardPaste, FileUp, ListMusic } from 'lucide-react';

interface DropZoneProps {
  onFileSelected: (file: File) => void;
  onPasteSubmit: (text: string) => void;
  onLoadSample: () => void;
  compact?: boolean;
}

export function DropZone({
  onFileSelected,
  onPasteSubmit,
  onLoadSample,
  compact = false,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  const handlePasteConvert = () => {
    if (!pasteText.trim()) return;
    onPasteSubmit(pasteText);
    setPasteText('');
    setPasteMode(false);
  };

  return (
    <div
      className={`rounded-xl border border-dashed transition-colors duration-150 ${
        isDragging
          ? 'border-orange-500 bg-orange-500/5'
          : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#14161A]'
      } ${compact ? 'p-5' : 'p-8 sm:p-12'}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.xml,.cue,.m3u,.m3u8,.csv,.tsv"
        className="hidden"
        onChange={handleInputChange}
      />

      {!pasteMode ? (
        <div className="flex flex-col items-center text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-600 dark:text-zinc-300 mb-5">
            <FileUp className="w-6 h-6" strokeWidth={1.75} />
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-2 [text-wrap:balance]">
            Drop your Rekordbox playlist export
          </h2>

          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
            Converts TXT (UTF-16LE &amp; UTF-8), XML, CUE, M3U, CSV, or raw pasted tracklists into clean Mixcloud, YouTube, SoundCloud, CUE, and CSV output. Runs locally in your browser.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
            >
              <FileUp className="w-4 h-4" />
              Choose File
            </button>

            <button
              type="button"
              onClick={() => setPasteMode(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
            >
              <ClipboardPaste className="w-4 h-4" />
              Paste Text
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
            >
              <ListMusic className="w-4 h-4" />
              Try Sample Set
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800/80 w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Rekordbox .txt</span>
            <span aria-hidden="true">·</span>
            <span>Rekordbox .xml</span>
            <span aria-hidden="true">·</span>
            <span>.cue</span>
            <span aria-hidden="true">·</span>
            <span>.m3u / .m3u8</span>
            <span aria-hidden="true">·</span>
            <span>.csv / .tsv</span>
            <span aria-hidden="true">·</span>
            <span>No uploads</span>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-2xl mx-auto text-left">
          <div className="flex items-center justify-between mb-3">
            <label
              htmlFor="raw-paste-input"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Paste Rekordbox export or tracklist lines
            </label>
            <button
              type="button"
              onClick={() => setPasteMode(false)}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              Back to Upload
            </button>
          </div>
          <textarea
            id="raw-paste-input"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={9}
            autoFocus
            placeholder={`Paste tab-separated Rekordbox rows, XML, CUE, or plain lines:\n\n00:00 Bicep - Glue (Original Mix)\n04:12 Peggy Gou - Starry Night [PG004]\n08:05 Disclosure - Latch feat. Sam Smith`}
            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0D0E11] px-3.5 py-3 text-sm font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500 resize-y"
          />
          <div className="mt-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setPasteText('');
                setPasteMode(false);
              }}
              className="px-4 py-2 text-sm font-medium rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePasteConvert}
              disabled={!pasteText.trim()}
              className="px-5 py-2 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Convert Playlist
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
