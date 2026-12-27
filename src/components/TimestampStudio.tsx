import React, { useEffect, useRef, useState } from 'react';
import {
  Flag,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';
import { Track } from '../types/playlist';
import { formatSeconds } from '../utils/formatter';

interface TimestampStudioProps {
  tracks: Track[];
  onSetTimestamp: (trackId: string, seconds: number | null) => void;
  onClearAllTimestamps: () => void;
  onGoToConverter: () => void;
}

export function TimestampStudio({
  tracks,
  onSetTimestamp,
  onClearAllTimestamps,
  onGoToConverter,
}: TimestampStudioProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timerStartRef = useRef<number | null>(null);
  const elapsedBeforePauseRef = useRef<number>(0);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [audioDuration, setAudioDuration] = useState<number>(0);

  const [isRunning, setIsRunning] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Determine next track to mark
  const nextUnmarkedIndex = tracks.findIndex((t) => t.timestampSec === null);
  const [selectedIndex, setSelectedIndex] = useState<number>(
    nextUnmarkedIndex !== -1 ? nextUnmarkedIndex : 0
  );

  // Keep object URL cleaned up
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Stopwatch loop when no audio file is loaded
  useEffect(() => {
    if (audioUrl || !isRunning) return;
    timerStartRef.current = performance.now();
    const interval = window.setInterval(() => {
      if (timerStartRef.current !== null) {
        const delta = (performance.now() - timerStartRef.current) / 1000;
        setCurrentSec(elapsedBeforePauseRef.current + delta * playbackRate);
      }
    }, 100);
    return () => {
      window.clearInterval(interval);
      if (timerStartRef.current !== null) {
        elapsedBeforePauseRef.current +=
          ((performance.now() - timerStartRef.current) / 1000) * playbackRate;
        timerStartRef.current = null;
      }
    };
  }, [audioUrl, isRunning, playbackRate]);

  // Sync playback rate to audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    if (audioUrl && audioRef.current) {
      if (audioRef.current.paused) {
        void audioRef.current.play();
        setIsRunning(true);
      } else {
        audioRef.current.pause();
        setIsRunning(false);
      }
    } else {
      setIsRunning((prev) => !prev);
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    setCurrentSec(0);
    elapsedBeforePauseRef.current = 0;
    timerStartRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const seekBy = (delta: number) => {
    const next = Math.max(
      0,
      audioUrl && audioDuration > 0
        ? Math.min(audioDuration, currentSec + delta)
        : currentSec + delta
    );
    setCurrentSec(next);
    elapsedBeforePauseRef.current = next;
    if (audioUrl && audioRef.current) {
      audioRef.current.currentTime = next;
    }
    if (timerStartRef.current !== null) {
      timerStartRef.current = performance.now();
    }
  };

  const markTrackAtCurrent = (targetIndex: number) => {
    const track = tracks[targetIndex];
    if (!track) return;
    const rounded = Math.max(0, Math.floor(currentSec));
    onSetTimestamp(track.id, rounded);
    if (targetIndex + 1 < tracks.length) {
      setSelectedIndex(targetIndex + 1);
    }
  };

  // Keyboard shortcuts: M to mark next track, Space to play/pause when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        markTrackAtCurrent(selectedIndex);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-15);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(15);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAudioName(file.name);
    setCurrentSec(0);
    setIsRunning(false);
    elapsedBeforePauseRef.current = 0;
    e.target.value = '';
  };

  const removeAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioName('');
    setAudioDuration(0);
    setIsRunning(false);
    setCurrentSec(0);
    elapsedBeforePauseRef.current = 0;
  };

  if (tracks.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4 text-zinc-500">
          <Headphones className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
          Import a playlist first
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-6">
          Load a Rekordbox export or sample playlist in the Converter tab, then come back here to tap exact drop timestamps live or synced to your mix audio file.
        </p>
        <button
          type="button"
          onClick={onGoToConverter}
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition-colors cursor-pointer"
        >
          Go to Converter
        </button>
      </div>
    );
  }

  const markedCount = tracks.filter((t) => t.timestampSec !== null).length;

  return (
    <div className="space-y-6">
      {/* Deck / Stopwatch Bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
              {audioName ? `Loaded audio · ${audioName}` : 'Live stopwatch mode · no audio required'}
            </p>
            <div className="font-mono text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">
              {formatSeconds(currentSec, currentSec >= 3600 ? 'hh:mm:ss' : 'mm:ss')}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 tabular-nums">
              {markedCount} of {tracks.length} tracks marked
              <span className="mx-1.5" aria-hidden="true">·</span>
              Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">Space</kbd> to play/pause
              <span className="mx-1.5" aria-hidden="true">·</span>
              Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">M</kbd> to stamp next track
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => seekBy(-15)}
              title="Back 15 seconds"
              aria-label="Back 15 seconds"
              className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isRunning ? 'Pause' : 'Start'}
            </button>

            <button
              type="button"
              onClick={() => seekBy(15)}
              title="Forward 15 seconds"
              aria-label="Forward 15 seconds"
              className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => markTrackAtCurrent(selectedIndex)}
              disabled={!tracks[selectedIndex]}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              Mark Track #{selectedIndex + 1}
            </button>

            <select
              aria-label="Playback speed"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
              className="px-2.5 py-2.5 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-orange-500"
            >
              <option value={1}>1.0x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
              <option value={4}>4.0x</option>
            </select>

            <button
              type="button"
              onClick={resetTimer}
              title="Reset timer to 00:00"
              className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Audio Scrubber or Load Audio Button */}
        <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {audioUrl ? (
            <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
              <audio
                ref={audioRef}
                src={audioUrl}
                onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration || 0)}
                onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
                onPlay={() => setIsRunning(true)}
                onPause={() => setIsRunning(false)}
                className="hidden"
              />
              <input
                type="range"
                min={0}
                max={audioDuration || 100}
                step={0.5}
                value={currentSec}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCurrentSec(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                aria-label="Seek mix audio"
                className="flex-1 accent-orange-500 cursor-pointer"
              />
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                {formatSeconds(currentSec)} / {formatSeconds(audioDuration)}
              </span>
              <button
                type="button"
                onClick={removeAudio}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                Remove audio
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Optionally load your recorded MP3, WAV, or M4A mix locally to scrub through and tap exact transitions.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Load Mix Audio (Local)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tracklist Marker Queue */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Track Marker Queue
          </h3>
          <div className="flex items-center gap-3">
            {markedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearAllTimestamps();
                  setSelectedIndex(0);
                }}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear All Marks
              </button>
            )}
            <button
              type="button"
              onClick={onGoToConverter}
              className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Back to Export
            </button>
          </div>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {tracks.map((track, idx) => {
            const isSelected = idx === selectedIndex;
            const isMarked = track.timestampSec !== null;
            return (
              <div
                key={track.id}
                onClick={() => setSelectedIndex(idx)}
                className={`px-5 py-3 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-orange-500/8 dark:bg-orange-500/10'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500 tabular-nums w-6 text-right shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {track.artist ? `${track.artist} - ${track.title}` : track.title || 'Untitled Track'}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {track.bpm ? `${track.bpm} BPM` : 'No BPM'}
                      {track.durationSec ? ` · ${formatSeconds(track.durationSec)}` : ''}
                      {isSelected ? ' · Up next' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isMarked
                        ? 'text-orange-600 dark:text-orange-400 font-medium'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {isMarked && track.timestampSec !== null
                      ? formatSeconds(track.timestampSec, track.timestampSec >= 3600 ? 'hh:mm:ss' : 'mm:ss')
                      : '--:--'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      markTrackAtCurrent(idx);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isMarked ? 'Re-stamp' : 'Stamp'}
                  </button>

                  {isMarked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetTimestamp(track.id, null);
                      }}
                      className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
