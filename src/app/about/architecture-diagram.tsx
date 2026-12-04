export function ArchitectureDiagram() {
  return (
    <figure className="grid content-center gap-3 rounded-xl bg-accent-deep p-4 text-accent-ink sm:p-6">
      <figcaption className="text-sm font-semibold text-gold-bright">Request and data flow</figcaption>
      <svg
        viewBox="0 0 360 310"
        role="img"
        aria-labelledby="architecture-title"
        aria-describedby="architecture-description"
        className="mx-auto block h-auto w-full max-w-[25rem]"
      >
        <title id="architecture-title">Mentorly Hub architecture</title>
        <desc id="architecture-description">
          Browsers load pages and submit forms to the Next.js app. Vercel Cron calls the app’s health
          and demo-date endpoints. Pages and Server Actions use a repository layer, which accesses
          Postgres through Drizzle when configured.
        </desc>

        <g fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M100 61v17m-4-4 4 4 4-4M100 143v17m-4-4 4 4 4-4M100 225v17m-4-4 4 4 4-4" className="stroke-accent-soft" />
          <path d="M290 61v52h-85m4-4-4 4 4 4" className="stroke-gold-bright" />
        </g>
        <g className="fill-accent-strong stroke-line-strong">
          <rect x="3" y="3" width="194" height="58" rx="10" />
          <rect x="3" y="85" width="194" height="58" rx="10" />
          <rect x="3" y="167" width="194" height="58" rx="10" />
          <rect x="3" y="249" width="194" height="58" rx="10" />
        </g>
        <rect x="226" y="3" width="131" height="58" rx="10" className="fill-accent-strong stroke-gold-bright" />

        <g textAnchor="middle" fontSize="17" fontWeight="600" className="fill-accent-ink">
          <text x="100" y="29">Browser</text>
          <text x="100" y="111">Next.js app</text>
          <text x="100" y="193">Repository layer</text>
          <text x="100" y="275">Postgres</text>
          <text x="291.5" y="29" className="fill-gold-bright">Vercel Cron</text>
        </g>
        <g textAnchor="middle" fontSize="14" className="fill-accent-soft">
          <text x="100" y="47">Page requests and forms</text>
          <text x="100" y="129">Pages and Server Actions</text>
          <text x="100" y="211">Reads and writes</text>
          <text x="100" y="293">Via Drizzle</text>
          <text x="291.5" y="47">Daily jobs</text>
        </g>
      </svg>
    </figure>
  );
}
