import { Clock, Copy, FolderOpen, Trash2 } from 'lucide-react';
import { SavedSet } from '../types/playlist';
import { getFormatLabel } from '../utils/parser';

interface SavedSetsViewProps {
  sets: SavedSet[];
  onLoadSet: (set: SavedSet) => void;
  onCopySet: (set: SavedSet) => void;
  onDeleteSet: (id: string) => void;
  onGoToConverter: () => void;
}

export function SavedSetsView({
  sets,
  onLoadSet,
  onCopySet,
  onDeleteSet,
  onGoToConverter,
}: SavedSetsViewProps) {
  if (sets.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4 text-zinc-500">
          <Clock className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
          No saved sets yet
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-6">
          Click Save inside the Converter output panel to keep a snapshot of your edited tracklists right in this browser.
        </p>
        <button
          type="button"
          onClick={onGoToConverter}
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition-colors cursor-pointer"
        >
          Open Converter
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] overflow-hidden">
      <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Saved Sets
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
            {sets.length} {sets.length === 1 ? 'set' : 'sets'} stored locally in your browser
          </p>
        </div>
      </div>

      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
        {sets.map((set) => {
          const savedDate = new Date(set.savedAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
          return (
            <div
              key={set.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {set.name || 'Untitled Mix'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                  {set.mixArtist ? `${set.mixArtist} · ` : ''}
                  {set.tracks.length} tracks
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {getFormatLabel(set.sourceFormat)}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  Saved {savedDate}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadSet(set)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => onCopySet(set)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSet(set.id)}
                  title="Delete saved set"
                  aria-label={`Delete ${set.name}`}
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
