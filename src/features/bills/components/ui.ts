// Shared control styles for the billing desk. One look for every panel.
// Mobbin-inspired: pill buttons, borderless gray fills, near-black primary.

export const inputClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-transparent bg-field px-3.5 py-2 text-base text-ink outline-none transition-colors placeholder:text-faint hover:bg-hover focus-visible:border-ink/20 focus-visible:bg-surface focus-visible:ring-4 focus-visible:ring-ink/5";

export const valueClass =
  "min-h-10 w-full min-w-0 rounded-lg border border-transparent bg-field px-2.5 py-1 text-base text-ink outline-none tabular-nums transition-colors placeholder:text-faint hover:bg-hover focus-visible:border-ink/20 focus-visible:bg-surface focus-visible:ring-4 focus-visible:ring-ink/5";

export const btnPrimary =
  "glass-rim-dark inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold tracking-[0.01em] text-white transition-colors hover:bg-accent-deep active:bg-accent-deep disabled:pointer-events-none disabled:opacity-40";

export const btnGhost =
  "glass-rim inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink/[0.04] px-5 text-sm font-semibold tracking-[0.01em] text-ink transition-colors hover:bg-ink/10 active:bg-ink/[0.14] disabled:pointer-events-none disabled:opacity-40";

export const btnQuiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-muted transition-colors hover:bg-hover hover:text-ink active:bg-active disabled:opacity-40";

export const btnSmall =
  "glass-rim inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-ink/[0.04] px-3.5 text-xs font-semibold tracking-[0.01em] text-ink transition-colors hover:bg-ink/10 active:bg-ink/[0.14] disabled:opacity-40";

export const sectionClass = "rounded-3xl bg-surface p-5 sm:p-6";

export const sectionTitle = "mb-4 text-base font-semibold tracking-tight text-ink";

export const backLink =
  "inline-flex min-h-8 w-fit items-center gap-1 rounded-full px-1 text-sm font-medium text-muted transition-colors hover:text-ink";
