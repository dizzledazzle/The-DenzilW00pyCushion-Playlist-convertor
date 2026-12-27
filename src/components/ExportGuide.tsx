export function ExportGuide() {
  const steps = [
    {
      index: '01',
      title: 'Export a Playlist or History Set from Rekordbox',
      body: 'In Rekordbox, right-click any playlist or recorded History session in the left sidebar and select "Export a playlist to a file" (.txt). For your whole library with multiple playlists, choose File → Export Collection in xml format.',
    },
    {
      index: '02',
      title: 'Drop the File or Paste It Here',
      body: 'Rekordbox writes .txt files in UTF-16LE encoding that break when pasted directly into Mixcloud. TheDizzleRekordbox decodes UTF-16LE, UTF-16BE, UTF-8, XML, CUE, M3U, and CSV automatically in your browser.',
    },
    {
      index: '03',
      title: 'Clean Up Track Names & Tune Timestamps',
      body: 'Strip file extensions, catalog codes, and "Original Mix" tags with one click. Adjust blend overlap seconds to estimate drop times from durations, or switch to the Timestamp Tool to stamp exact transitions while listening to your audio.',
    },
    {
      index: '04',
      title: 'Copy Straight Into Mixcloud, YouTube, or SoundCloud',
      body: 'Choose your destination tab, copy the formatted output, and paste it directly into your upload page. Download .cue sheets or .csv backups anytime for your archive.',
    },
  ];

  const shortcuts = [
    { key: 'Space', desc: 'Play or pause mix audio / stopwatch' },
    { key: 'M', desc: 'Mark timestamp on the selected track and advance' },
    { key: '← / →', desc: 'Skip backward or forward 15 seconds' },
  ];

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-2">
          How to convert a Rekordbox set for Mixcloud
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl mb-8">
          Everything executes locally inside your browser tab. No playlist files or audio recordings are ever uploaded to a server.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
          {steps.map((step) => (
            <div key={step.index} className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <p className="font-mono text-xs text-orange-600 dark:text-orange-400 mb-1.5 tabular-nums">
                {step.index}.
              </p>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-4">
            Supported Input Formats
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5">
              <dt className="font-mono text-xs text-zinc-800 dark:text-zinc-200">Rekordbox .txt</dt>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400 text-right">UTF-16LE / UTF-16BE / UTF-8 TSV</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5">
              <dt className="font-mono text-xs text-zinc-800 dark:text-zinc-200">Rekordbox .xml</dt>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400 text-right">Collection + playlist picker</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5">
              <dt className="font-mono text-xs text-zinc-800 dark:text-zinc-200">.cue</dt>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400 text-right">Extracts INDEX 01 drop times</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5">
              <dt className="font-mono text-xs text-zinc-800 dark:text-zinc-200">.m3u / .m3u8</dt>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400 text-right">Parses #EXTINF durations &amp; tags</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-mono text-xs text-zinc-800 dark:text-zinc-200">.csv / Plain text</dt>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400 text-right">Comma, tab, or Artist - Title lines</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161A] p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-4">
            Timestamp Tool Shortcuts
          </h3>
          <dl className="space-y-3.5 text-sm">
            {shortcuts.map((sc) => (
              <div key={sc.key} className="flex items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5 last:border-b-0 last:pb-0">
                <dt className="font-mono text-xs px-2 py-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shrink-0">
                  {sc.key}
                </dt>
                <dd className="text-xs text-zinc-600 dark:text-zinc-400 text-right">{sc.desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
