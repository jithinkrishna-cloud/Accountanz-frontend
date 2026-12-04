"use client";

import { ArrowLeft, Check } from "lucide-react";
import { Logo } from "@/components/layouts/logo";
import { cn } from "@/lib/utils";

export interface StepMeta {
  label: string;
  /** Headline in two tones: plain, then accent. */
  title: [string, string];
  description: string;
  tipsTitle: string;
  tips: string[];
}

export const STEPS: StepMeta[] = [
  {
    label: "Sign up",
    title: ["Create your", "account."],
    description: "You'll sign in with these details as the company owner. Your answers are saved as you go.",
    tipsTitle: "Before you start",
    tips: ["Takes about 5 minutes", "Use a mobile number you can be reached on", "You can stop and continue later"],
  },
  {
    label: "Structure",
    title: ["About your", "business."],
    description: "The type of entity decides which returns and filings we handle for you.",
    tipsTitle: "Structures we support",
    tips: ["Private Limited and OPC: ROC filings, GST, TDS, income tax", "LLP: lighter annual compliance", "Partnership and proprietorship: books, GST and income tax"],
  },
  {
    label: "Company details",
    title: ["Company", "details."],
    description: "Tell us what the company does so your accountant has context from day one.",
    tipsTitle: "What to share",
    tips: ["A plain-English description is enough", "GSTIN and PAN are optional now", "Add a website only if it's live"],
  },
  {
    label: "Business size",
    title: ["How big is the", "work?"],
    description: "Volume and team size decide which package fits and how much time your accountant needs.",
    tipsTitle: "Rough numbers are fine",
    tips: ["Count sales invoices and purchase bills together", "Employees means people on payroll", "You can change package later"],
  },
  {
    label: "Books",
    title: ["Your", "books."],
    description: "Where your accounts are kept today, and how far behind they are.",
    tipsTitle: "Good to know",
    tips: ["We keep your books on JournL, and you can always see them", "Pending months are caught up first", "Catch-up work is quoted separately"],
  },
  {
    label: "Package",
    title: ["Choose your", "package."],
    description: "We've marked the package that fits your answers. Pick any one.",
    tipsTitle: "Every package includes",
    tips: ["A named, verified accountant", "Work checked by a reviewer before it reaches you", "Your own client portal for documents and updates"],
  },
  {
    label: "Pricing",
    title: ["Transparent", "pricing."],
    description: "Every charge shown up front. Nothing new appears at payment.",
    tipsTitle: "Your price",
    tips: [],
  },
  {
    label: "Payment",
    title: ["Confirm and", "pay."],
    description: "Pay now to start straight away, or talk to us first.",
    tipsTitle: "Your price",
    tips: [],
  },
  {
    label: "Documents",
    title: ["Share your", "documents."],
    description: "These help your accountant start on day one. You can also add them later.",
    tipsTitle: "Accepted files",
    tips: ["PDF, JPG or PNG", "Clear scans or photos are fine", "Shared only with your accounting team"],
  },
];

/** Split screen: dark step panel (desktop) and one question at a time on the right. */
export function SignupShell({
  step,
  reached,
  onJump,
  aside,
  footer,
  onBack,
  children,
}: {
  /** Current step, 1-based. */
  step: number;
  /** Furthest step reached; earlier ones can be revisited. */
  reached: number;
  onJump?: (step: number) => void;
  /** Replaces the tips box (the price summary on the pricing steps). */
  aside?: React.ReactNode;
  footer?: React.ReactNode;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const meta = STEPS[step - 1]!;
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(160deg,oklch(0.27_0.05_190),oklch(0.16_0.02_200)_55%,oklch(0.12_0.01_210))] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start">
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-24 size-112 rounded-full bg-[oklch(0.6_0.12_175)] opacity-15 blur-3xl" />
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-10 py-10 [scrollbar-width:none] xl:px-14">
          <Logo inverted />
          <p className="mt-14 text-xs font-semibold tracking-[0.18em] text-[oklch(0.8_0.12_175)] uppercase">Step {step}</p>
          <h2 className="mt-3 text-4xl leading-[1.05] font-semibold tracking-tight xl:text-5xl">
            {meta.title[0]}
            <br />
            <span className="text-[oklch(0.75_0.13_175)]">{meta.title[1]}</span>
          </h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-white/70">{meta.description}</p>

          <ol className="mt-10 space-y-0">
            {STEPS.map((s, i) => {
              const n = i + 1;
              const done = n < step || (n <= reached && n !== step);
              const current = n === step;
              const canJump = onJump && n !== step && n <= reached && n > 1;
              return (
                <li key={s.label} className="relative flex items-center gap-3 py-2">
                  {i < STEPS.length - 1 && <span aria-hidden className="absolute top-8 left-[11px] h-[calc(100%-16px)] w-px bg-white/15" />}
                  <span
                    className={cn(
                      "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                      current ? "bg-[oklch(0.65_0.12_178)] text-white" : done ? "text-[oklch(0.78_0.12_175)] ring-1 ring-[oklch(0.65_0.12_178)]" : "text-white/40 ring-1 ring-white/20",
                    )}
                  >
                    {done && !current ? <Check className="size-3.5" aria-hidden /> : n}
                  </span>
                  {canJump ? (
                    <button type="button" onClick={() => onJump(n)} className="text-sm text-white/85 hover:text-white hover:underline">
                      {s.label}
                    </button>
                  ) : (
                    <span className={cn("text-sm", current ? "font-semibold text-white" : done ? "text-white/85" : "text-white/40")} aria-current={current ? "step" : undefined}>
                      {s.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.04] p-5">
            {aside ?? (
              <>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-white/50 uppercase">{meta.tipsTitle}</p>
                <ul className="mt-3 space-y-2.5">
                  {meta.tips.map((t) => (
                    <li key={t} className="flex gap-2.5 text-sm text-white/85">
                      <Check className="mt-0.5 size-4 shrink-0 text-[oklch(0.75_0.13_175)]" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {footer && <div className="mt-auto flex items-center justify-between pt-10 text-xs text-white/45">{footer}</div>}
        </div>
      </aside>

      <section className="flex flex-col px-4 py-8 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between lg:hidden">
          <Logo />
          <span className="text-muted-foreground text-xs">
            Step {step} of {STEPS.length} · {meta.label}
          </span>
        </div>
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
          {onBack && (
            <button type="button" onClick={onBack} className="text-muted-foreground hover:text-foreground mb-6 inline-flex w-fit items-center gap-1.5 text-sm">
              <ArrowLeft className="size-4" aria-hidden /> Back
            </button>
          )}
          {children}
        </div>
      </section>
    </main>
  );
}

/** A question heading on the right-hand side. */
export function Question({ title, hint, children }: { title: string; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      {hint && <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{hint}</p>}
      {children}
    </div>
  );
}

/** A selectable card (radio-like). */
export function ChoiceCard({
  selected,
  onSelect,
  title,
  description,
  extra,
  badge,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  description?: string;
  extra?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors",
        selected ? "border-primary bg-primary/5 ring-primary/30 ring-2" : "hover:border-primary/50 hover:bg-muted/40",
      )}
    >
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>
        {selected && <Check className="size-3" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {title} {badge}
        </span>
        {description && <span className="text-muted-foreground mt-0.5 block text-sm">{description}</span>}
        {extra}
      </span>
    </button>
  );
}

/** A small pill toggle, for multi-select answers. */
export function Pill({ selected, onToggle, children }: { selected: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn("rounded-full border px-4 py-2 text-sm transition-colors", selected ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted")}
    >
      {children}
    </button>
  );
}
