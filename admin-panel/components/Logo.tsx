export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`flex items-center gap-2 font-bold tracking-tight ${light ? "text-white" : ""}`}>
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-slate" aria-hidden>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a7 7 0 1 0 1 8" /><path d="M12 12h8m-3-3 3 3-3 3" /></svg>
      </span>
      SecondLife <span className="rounded bg-white/15 px-1.5 text-[10px] font-semibold uppercase tracking-wide">Admin</span>
    </span>
  );
}
