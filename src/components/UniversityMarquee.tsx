"use client";

const UNIVERSITIES = [
  { name: "MIT", rank: "QS #1" },
  { name: "Stanford University", rank: "QS #5" },
  { name: "Harvard University", rank: "QS #4" },
  { name: "Tsinghua University", rank: "QS #20" },
  { name: "Peking University", rank: "QS #14" },
  { name: "University of Oxford", rank: "QS #3" },
  { name: "University of Cambridge", rank: "QS #2" },
  { name: "ETH Zurich", rank: "QS #7" },
  { name: "UC Berkeley", rank: "QS #12" },
  { name: "Fudan University", rank: "QS #39" },
];

export function UniversityMarquee() {
  const items = [...UNIVERSITIES, ...UNIVERSITIES];

  return (
    <section className="py-7 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 mb-4 text-center">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Актуальные требования и стратегии для ведущих вузов мира
        </span>
      </div>

      <div
        className="relative w-full overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
        }}
      >
        <div className="animate-marquee gap-3 py-1">
          {items.map((u, idx) => (
            <div
              key={`${u.name}-${idx}`}
              className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] shrink-0"
            >
              <span className="font-display font-semibold text-[13.5px] text-[var(--text-primary)] whitespace-nowrap">
                {u.name}
              </span>
              <span className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                {u.rank}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
