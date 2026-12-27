import { useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { TimestampStyle, Track } from '../types/playlist';
import { formatSeconds } from '../utils/formatter';
import { parseTimeToSeconds } from '../utils/parser';

interface TrackTableProps {
  tracks: Track[];
  computedTimestamps: (number | null)[];
  timestampStyle: TimestampStyle;
  canRestore: boolean;
  onUpdateTrack: (id: string, patch: Partial<Track>) => void;
  onDeleteTrack: (id: string) => void;
  onMoveTrack: (index: number, direction: 'up' | 'down') => void;
  onSwapAll: () => void;
  onAddTrack: () => void;
  onClearManualTimestamps: () => void;
  onRestoreOriginal: () => void;
}

export function TrackTable({
  tracks,
  computedTimestamps,
  timestampStyle,
  canRestore,
  onUpdateTrack,
  onDeleteTrack,
  onMoveTrack,
  onSwapAll,
  onAddTrack,
  onClearManualTimestamps,
  onRestoreOriginal,
}: TrackTableProps) {
  const [query, setQuery] = useState('');
  const [editingTsId, setEditingTsId] = useState<string | null>(null);
  const [editingTsValue, setEditingTsValue] = useState('');

  const hasManualTimestamps = tracks.some((t) => t.timestampSec !== null);
  const maxTimestamp = computedTimestamps.reduce<number>(
    (acc, v) => (v !== null && v > acc ? v : acc),
    0
  );
  const forceHours = maxTimestamp >= 3600;

  const filteredItems = tracks
    .map((track, originalIndex) => ({
      track,
      originalIndex,
      effectiveTimestamp: computedTimestamps[originalIndex] ?? null,
    }))
    .filter(({ track }) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        track.artist.toLowerCase().includes(q) ||
        track.title.toLowerCase().includes(q) ||
        track.genre.toLowerCase().includes(q) ||
        track.key.toLowerCase().includes(q) ||
        track.bpm.toLowerCase().includes(q)
      );
    });

  const startTimestampEdit = (track: Track, currentSec: number | null) => {
    setEditingTsId(track.id);
    setEditingTsValue(
      currentSec !== null ? formatSeconds(currentSec, timestampStyle, forceHours) : ''
    );
  };

  const commitTimestampEdit = (id: string) => {
    const trimmed = editingTsValue.trim();
    if (!trimmed) {
      onUpdateTrack(id, { timestampSec: null });
    } else {
      const parsed = parseTimeToSeconds(trimmed);
      if (parsed !== null) {
        onUpdateTrack(id, { timestampSec: parsed });
      }
    }
    setEditingTsId(null);
    setEditingTsValue('');
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[190px] max-w-xs">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tracks, artist, key..."
            aria-label="Filter tracks"
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSwapAll}
            title="Swap Artist and Title for every track"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Swap All
          </button>

          {hasManualTimestamps && (
            <button
              type="button"
              onClick={onClearManualTimestamps}
              title="Reset manual timestamps back to auto-calculated durations"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Auto Timestamps
            </button>
          )}

          {canRestore && (
            <button
              type="button"
              onClick={onRestoreOriginal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Original
            </button>
          )}

          <button
            type="button"
            onClick={onAddTrack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Track
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <th className="py-2.5 pl-4 pr-2 w-10 text-right tabular-nums">#</th>
              <th className="py-2.5 px-2 w-24">Time</th>
              <th className="py-2.5 px-2 min-w-[150px]">Artist</th>
              <th className="py-2.5 px-2 min-w-[200px]">Track Title</th>
              <th className="py-2.5 px-2 w-16 text-right hidden sm:table-cell">BPM</th>
              <th className="py-2.5 px-2 w-14 text-right hidden sm:table-cell">Key</th>
              <th className="py-2.5 pl-2 pr-4 w-28 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 px-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  {tracks.length === 0
                    ? 'No tracks in this playlist yet. Add a track or import a file.'
                    : `No tracks match "${query}".`}
                </td>
              </tr>
            ) : (
              filteredItems.map(({ track, originalIndex, effectiveTimestamp }) => {
                const isManualTs = track.timestampSec !== null;
                const tsDisplay =
                  effectiveTimestamp !== null
                    ? formatSeconds(effectiveTimestamp, timestampStyle, forceHours)
                    : '--:--';

                return (
                  <tr
                    key={track.id}
                    className="group hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-1.5 pl-4 pr-2 text-xs font-mono text-zinc-400 dark:text-zinc-500 text-right tabular-nums select-none">
                      {originalIndex + 1}
                    </td>

                    <td className="py-1.5 px-2">
                      {editingTsId === track.id ? (
                        <input
                          type="text"
                          value={editingTsValue}
                          autoFocus
                          placeholder="00:00"
                          onChange={(e) => setEditingTsValue(e.target.value)}
                          onBlur={() => commitTimestampEdit(track.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitTimestampEdit(track.id);
                            if (e.key === 'Escape') {
                              setEditingTsId(null);
                              setEditingTsValue('');
                            }
                          }}
                          className="w-20 px-1.5 py-1 text-xs font-mono tabular-nums rounded border border-orange-500 bg-white dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startTimestampEdit(track, effectiveTimestamp)}
                          title="Click to edit timestamp (leave blank for auto)"
                          className={`font-mono text-xs tabular-nums px-1.5 py-1 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors cursor-pointer whitespace-nowrap ${
                            isManualTs
                              ? 'text-orange-600 dark:text-orange-400 font-medium'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {tsDisplay}
                        </button>
                      )}
                    </td>

                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        value={track.artist}
                        placeholder="Artist"
                        aria-label={`Artist for track ${originalIndex + 1}`}
                        onChange={(e) => onUpdateTrack(track.id, { artist: e.target.value })}
                        className="w-full bg-transparent px-1.5 py-1 text-sm text-zinc-900 dark:text-zinc-100 rounded border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 focus:border-orange-500 focus:bg-white dark:focus:bg-[#0D0E11] focus:outline-none"
                      />
                    </td>

                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        value={track.title}
                        placeholder="Track Title"
                        aria-label={`Title for track ${originalIndex + 1}`}
                        onChange={(e) => onUpdateTrack(track.id, { title: e.target.value })}
                        className="w-full bg-transparent px-1.5 py-1 text-sm font-medium text-zinc-900 dark:text-zinc-100 rounded border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 focus:border-orange-500 focus:bg-white dark:focus:bg-[#0D0E11] focus:outline-none"
                      />
                    </td>

                    <td className="py-1.5 px-2 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden sm:table-cell">
                      {track.bpm || '—'}
                    </td>

                    <td className="py-1.5 px-2 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden sm:table-cell">
                      {track.key || '—'}
                    </td>

                    <td className="py-1.5 pl-2 pr-4">
                      <div className="flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => onMoveTrack(originalIndex, 'up')}
                          disabled={originalIndex === 0 || Boolean(query.trim())}
                          title="Move up"
                          aria-label={`Move track ${originalIndex + 1} up`}
                          className="p-1.5 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveTrack(originalIndex, 'down')}
                          disabled={originalIndex === tracks.length - 1 || Boolean(query.trim())}
                          title="Move down"
                          aria-label={`Move track ${originalIndex + 1} down`}
                          className="p-1.5 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTrack(track.id, {
                              artist: track.title,
                              title: track.artist,
                            })
                          }
                          title="Swap Artist and Title"
                          aria-label={`Swap artist and title for track ${originalIndex + 1}`}
                          className="p-1.5 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTrack(track.id)}
                          title="Remove track"
                          aria-label={`Remove track ${originalIndex + 1}`}
                          className="p-1.5 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
