"use client";

import { CheckCircle2, ChevronDown, FileUp, Loader2, Minus, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { PasswordInput } from "@/components/shared/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { clientPortalService } from "@/features/client-portal/services/client-portal-service";
import { ApiError } from "@/lib/api-client";
import { INDIAN_STATES } from "@/lib/constants";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChoiceCard, Pill, Question } from "./signup-shell";
import type { BusinessType, EmployeeBand, InvoiceBand, SalesChannel, SignupAnswers, SignupPackage, SignupState } from "../types";

type FieldErrors = Record<string, string | undefined>;

export const errorsOf = (err: unknown): FieldErrors =>
  err instanceof ApiError ? Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, v?.[0]])) : {};

function Continue({ pending, disabled, children = "Continue", onClick }: { pending?: boolean; disabled?: boolean; children?: React.ReactNode; onClick?: () => void }) {
  return (
    <Button type={onClick ? "button" : "submit"} onClick={onClick} disabled={pending || disabled} className="mt-6 h-12 w-full text-base">
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="border-destructive/30 bg-destructive/5 text-destructive mt-4 rounded-lg border px-3 py-2 text-sm">
      {message}
    </p>
  ) : null;
}

/* ---------------------------------------------------------------- 1. Sign up */

export function AccountStep({ onSubmit }: { onSubmit: (v: { fullName: string; email: string; phone: string; password: string }) => Promise<void> }) {
  const [v, setV] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: FieldErrors = {};
    if (v.fullName.trim().length < 2) local.fullName = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) local.email = "Enter a valid email address";
    if (!/^(\+?91)?[6-9]\d{9}$/.test(v.phone.replace(/[\s-]/g, ""))) local.phone = "Enter a 10-digit mobile number";
    if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) local.password = "At least 8 characters, with a letter and a number";
    if (v.confirm !== v.password) local.confirm = "Passwords don't match";
    setErrors(local);
    if (Object.keys(local).length) return;
    setPending(true);
    setError(null);
    try {
      await onSubmit({ fullName: v.fullName.trim(), email: v.email.trim(), phone: v.phone, password: v.password });
    } catch (err) {
      const fe = errorsOf(err);
      setErrors(fe);
      if (!Object.keys(fe).length) setError(err instanceof ApiError ? err.message : "Couldn't create your account. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <Question title="Create your account" hint="Register your business and get matched with a dedicated, qualified accountant." />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="fullName" label="Your full name" error={errors.fullName} className="sm:col-span-2">
          <Input id="fullName" autoComplete="name" autoFocus value={v.fullName} onChange={set("fullName")} />
        </FormField>
        <FormField id="email" label="Work email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" value={v.email} onChange={set("email")} />
        </FormField>
        <FormField id="phone" label="Mobile number" error={errors.phone} hint="For payment and updates.">
          <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98765 43210" value={v.phone} onChange={set("phone")} />
        </FormField>
        <FormField id="password" label="Password" error={errors.password}>
          <PasswordInput id="password" autoComplete="new-password" invalid={!!errors.password} value={v.password} onChange={set("password")} />
        </FormField>
        <FormField id="confirm" label="Confirm password" error={errors.confirm}>
          <PasswordInput id="confirm" autoComplete="new-password" invalid={!!errors.confirm} value={v.confirm} onChange={set("confirm")} />
        </FormField>
      </div>
      <FormError message={error} />
      <Continue pending={pending}>Create account</Continue>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Log in
        </Link>
        {" · "}
        Are you an accountant?{" "}
        <Link href="/register/accountant" className="text-primary font-medium hover:underline">
          Apply here
        </Link>
      </p>
    </form>
  );
}

/* ---------------------------------------------------------------- 2. Structure */

const STRUCTURES: { value: BusinessType; title: string; description: string }[] = [
  { value: "private_limited", title: "Private Limited", description: "Founders who plan to raise investment or add shareholders." },
  { value: "llp", title: "LLP", description: "Professional partnerships with lighter annual compliance." },
  { value: "opc", title: "One Person Company (OPC)", description: "A single founder who wants limited liability." },
  { value: "partnership", title: "Partnership firm", description: "Two or more partners under a partnership deed." },
  { value: "proprietorship", title: "Sole proprietorship", description: "One owner trading in their own name." },
  { value: "public_limited", title: "Public Limited", description: "Larger companies with public shareholders." },
];

const QUIZ: { q: string; hint?: string; options: { label: string; value: string }[] }[] = [
  { q: "How many owners does the business have?", hint: "Owners are shareholders or partners, not employees.", options: [{ label: "Just me", value: "one" }, { label: "Two or more", value: "many" }] },
  { q: "Is it registered as a company with the MCA?", hint: "Look for a CIN or LLPIN on your certificate.", options: [{ label: "Yes, a company (CIN)", value: "company" }, { label: "Yes, an LLP (LLPIN)", value: "llp" }, { label: "No", value: "no" }] },
  { q: "Do you plan to raise investment or issue shares?", options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
];

function suggestStructure(a: string[]): BusinessType {
  const [owners, registered, raising] = a;
  if (registered === "llp") return "llp";
  if (registered === "company") return owners === "one" && raising !== "yes" ? "opc" : "private_limited";
  return owners === "one" ? "proprietorship" : "partnership";
}

export function StructureStep({ initial, onSubmit }: { initial: BusinessType | null; onSubmit: (a: SignupAnswers) => Promise<void> }) {
  const [value, setValue] = useState<BusinessType | null>(initial);
  const [quiz, setQuiz] = useState<string[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (quiz && quiz.length < QUIZ.length) {
    const q = QUIZ[quiz.length]!;
    return (
      <div>
        <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
          Question {quiz.length + 1} of {QUIZ.length}
        </p>
        <Question title={q.q} hint={q.hint} />
        <div className="grid gap-3" role="radiogroup">
          {q.options.map((o) => (
            <ChoiceCard
              key={o.value}
              selected={false}
              title={o.label}
              onSelect={() => {
                const next = [...quiz, o.value];
                if (next.length === QUIZ.length) {
                  setValue(suggestStructure(next));
                  setQuiz(null);
                } else setQuiz(next);
              }}
            />
          ))}
        </div>
        <Button variant="outline" className="mt-6" onClick={() => setQuiz(quiz.length ? quiz.slice(0, -1) : null)}>
          Back
        </Button>
      </div>
    );
  }

  const submit = async () => {
    if (!value) return setError("Choose your business structure");
    setPending(true);
    setError(null);
    try {
      await onSubmit({ step: 2, business_type: value });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <Question title="What type of business is it?" />
      <div className="grid gap-3" role="radiogroup" aria-label="Business structure">
        {STRUCTURES.map((s) => (
          <ChoiceCard key={s.value} selected={value === s.value} onSelect={() => setValue(s.value)} title={s.title} description={s.description} />
        ))}
      </div>
      <div className="bg-muted/40 mt-4 rounded-xl border p-4">
        <p className="font-medium">Not sure?</p>
        <p className="text-muted-foreground mt-0.5 text-sm">Answer {QUIZ.length} quick questions and we&apos;ll suggest one.</p>
        <Button variant="outline" className="mt-3" onClick={() => setQuiz([])}>
          Answer {QUIZ.length} quick questions
        </Button>
      </div>
      <FormError message={error} />
      <Continue pending={pending} onClick={() => void submit()} />
    </div>
  );
}

/* ---------------------------------------------------------------- 3. Company details */

export function CompanyStep({ state, onSubmit }: { state: SignupState; onSubmit: (a: SignupAnswers) => Promise<void> }) {
  const [v, setV] = useState({
    legal_name: state.company.legal_name ?? "",
    description: state.profile.description ?? "",
    website: state.profile.website ?? "",
    state: state.company.state ?? "",
    gstin: state.company.gstin ?? "",
    pan: state.company.pan ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: FieldErrors = {};
    if (v.legal_name.trim().length < 2) local.legal_name = "Enter the company's legal name";
    if (v.description.trim().length < 10) local.description = "Describe the business in a sentence or two";
    if (!v.state) local.state = "Choose a state";
    setErrors(local);
    if (Object.keys(local).length) return;
    setPending(true);
    try {
      await onSubmit({
        step: 3,
        legal_name: v.legal_name.trim(),
        description: v.description.trim(),
        website: v.website.trim() || null,
        state: v.state,
        gstin: v.gstin.trim() || null,
        pan: v.pan.trim() || null,
      });
    } catch (err) {
      setErrors(errorsOf(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <Question title="Company details" hint="Briefly describe what the company does. Add a website only if it's live." />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="legal_name" label="Legal name" error={errors.legal_name} className="sm:col-span-2">
          <Input id="legal_name" autoComplete="organization" placeholder="Acme Traders Private Limited" value={v.legal_name} onChange={set("legal_name")} />
        </FormField>
        <FormField id="description" label="What does the business do?" error={errors.description} className="sm:col-span-2">
          <Textarea id="description" rows={4} placeholder="We sell kitchenware online through our website and Amazon." value={v.description} onChange={set("description")} />
        </FormField>
        <FormField id="state" label="State" error={errors.state}>
          <Select value={v.state} onValueChange={(s) => setV({ ...v, state: s })}>
            <SelectTrigger id="state" className="w-full">
              <SelectValue placeholder="Select a state" />
            </SelectTrigger>
            <SelectContent>
              {INDIAN_STATES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="website" label="Website" hint="Optional" error={errors.website}>
          <Input id="website" type="url" placeholder="https://example.com" value={v.website} onChange={set("website")} />
        </FormField>
        <FormField id="gstin" label="GSTIN" hint="Optional" error={errors.gstin}>
          <Input id="gstin" className="font-mono uppercase" maxLength={15} placeholder="22AAAAA0000A1Z5" value={v.gstin} onChange={set("gstin")} />
        </FormField>
        <FormField id="pan" label="Company PAN" hint="Optional" error={errors.pan}>
          <Input id="pan" className="font-mono uppercase" maxLength={10} placeholder="AAAAA0000A" value={v.pan} onChange={set("pan")} />
        </FormField>
      </div>
      <Continue pending={pending} />
    </form>
  );
}

/* ---------------------------------------------------------------- 4. Business size */

const INVOICE_OPTIONS: { value: InvoiceBand; label: string }[] = [
  { value: "under_50", label: "Under 50" },
  { value: "50_200", label: "50 – 200" },
  { value: "200_1000", label: "200 – 1,000" },
  { value: "over_1000", label: "Over 1,000" },
];
const EMPLOYEE_OPTIONS: { value: EmployeeBand; label: string }[] = [
  { value: "none", label: "None" },
  { value: "1_10", label: "1 – 10" },
  { value: "11_50", label: "11 – 50" },
  { value: "over_50", label: "Over 50" },
];
const CHANNEL_OPTIONS: { value: SalesChannel; label: string }[] = [
  { value: "offline", label: "Shop / offline" },
  { value: "own_website", label: "Own website" },
  { value: "marketplaces", label: "Amazon, Flipkart etc." },
  { value: "b2b", label: "To other businesses" },
  { value: "services", label: "Services / consulting" },
];

export function SizeStep({ state, onSubmit }: { state: SignupState; onSubmit: (a: SignupAnswers) => Promise<void> }) {
  const p = state.profile;
  const [invoices, setInvoices] = useState<InvoiceBand | undefined>(p.invoices_per_month);
  const [employees, setEmployees] = useState<EmployeeBand | undefined>(p.employees);
  const [gst, setGst] = useState<boolean | undefined>(p.gst_registered);
  const [channels, setChannels] = useState<SalesChannel[]>(p.channels ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    if (!invoices || !employees || gst === undefined) return setError("Answer the three questions to continue");
    setPending(true);
    setError(null);
    try {
      await onSubmit({ step: 4, invoices_per_month: invoices, employees, gst_registered: gst, channels });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-7">
      <Question title="How much work is there each month?" />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Sales invoices and purchase bills per month</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {INVOICE_OPTIONS.map((o) => (
            <Pill key={o.value} selected={invoices === o.value} onToggle={() => setInvoices(o.value)}>
              {o.label}
            </Pill>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Employees on payroll</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {EMPLOYEE_OPTIONS.map((o) => (
            <Pill key={o.value} selected={employees === o.value} onToggle={() => setEmployees(o.value)}>
              {o.label}
            </Pill>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Registered for GST?</legend>
        <div className="flex gap-2">
          <Pill selected={gst === true} onToggle={() => setGst(true)}>
            Yes
          </Pill>
          <Pill selected={gst === false} onToggle={() => setGst(false)}>
            No
          </Pill>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Where do you sell? <span className="text-muted-foreground font-normal">(choose any)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {CHANNEL_OPTIONS.map((o) => (
            <Pill key={o.value} selected={channels.includes(o.value)} onToggle={() => setChannels(channels.includes(o.value) ? channels.filter((c) => c !== o.value) : [...channels, o.value])}>
              {o.label}
            </Pill>
          ))}
        </div>
      </fieldset>
      <FormError message={error} />
      <Continue pending={pending} onClick={() => void submit()} />
    </div>
  );
}

/* ---------------------------------------------------------------- 5. Books */

export function BooksStep({ state, onSubmit }: { state: SignupState; onSubmit: (a: SignupAnswers) => Promise<void> }) {
  const [software, setSoftware] = useState<"journl" | "none" | null>(state.step > 5 ? state.company.accounting_software : null);
  const [backlog, setBacklog] = useState(state.profile.backlog_months ?? 0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    if (!software) return setError("Tell us where your books are kept");
    setPending(true);
    setError(null);
    try {
      await onSubmit({ step: 5, accounting_software: software, backlog_months: backlog });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <Question title="Where are your books kept today?" />
      <div className="grid gap-3" role="radiogroup">
        <ChoiceCard selected={software === "journl"} onSelect={() => setSoftware("journl")} title="JournL" description="We connect to your JournL company and work in it directly." />
        <ChoiceCard
          selected={software === "none"}
          onSelect={() => setSoftware("none")}
          title="Something else, or not yet"
          description="Tally, Zoho, Excel or paper. We set up your books on JournL and move you across."
        />
      </div>

      <div className="mt-8">
        <p className="text-sm font-medium">How many months of books are pending?</p>
        <p className="text-muted-foreground mt-0.5 text-sm">Months not yet recorded, which we&apos;d need to catch up first.</p>
        <div className="mt-3 flex items-center rounded-xl border p-2">
          <Button type="button" variant="outline" size="icon" aria-label="Fewer months" disabled={backlog <= 0} onClick={() => setBacklog(backlog - 1)}>
            <Minus className="size-4" />
          </Button>
          <p className="flex-1 text-center text-2xl font-semibold tabular-nums" aria-live="polite">
            {backlog}
            <span className="text-muted-foreground ml-1 text-sm font-normal">{backlog === 1 ? "month" : "months"}</span>
          </p>
          <Button type="button" variant="outline" size="icon" aria-label="More months" disabled={backlog >= 36} onClick={() => setBacklog(backlog + 1)}>
            <Plus className="size-4" />
          </Button>
        </div>
        {backlog > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Catch-up work is quoted separately after your accountant reviews the records.</p>}
      </div>
      <FormError message={error} />
      <Continue pending={pending} onClick={() => void submit()} />
    </div>
  );
}

/* ---------------------------------------------------------------- 6. Package */

const CYCLE_LABEL: Record<SignupPackage["billing_cycle"], string> = { monthly: "Billed monthly", quarterly: "Billed quarterly", yearly: "Billed yearly" };

export function PackageStep({ state, onSubmit }: { state: SignupState; onSubmit: (packageId: number) => Promise<void> }) {
  const [value, setValue] = useState<number | null>(state.quote?.package_id ?? state.recommended_package_id);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    if (!value) return setError("Choose a package");
    setPending(true);
    setError(null);
    try {
      await onSubmit(value);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setPending(false);
    }
  };

  if (!state.packages.length) {
    return (
      <div>
        <Question title="Choose your package" hint="Our packages are being updated. Talk to us and we'll suggest the right one." />
      </div>
    );
  }

  return (
    <div>
      <Question title="Choose your package" />
      <div className="grid gap-3" role="radiogroup" aria-label="Packages">
        {state.packages.map((p) => (
          <ChoiceCard
            key={p.id}
            selected={value === p.id}
            onSelect={() => setValue(p.id)}
            title={p.name}
            badge={
              p.id === state.recommended_package_id ? (
                <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                  <Sparkles className="size-3" aria-hidden /> Recommended for you
                </span>
              ) : undefined
            }
            description={p.description ?? undefined}
            extra={
              <span className="mt-2 block">
                <span className="text-primary text-base font-semibold">{formatINR(p.monthly_fee)}</span>
                <span className="text-muted-foreground text-sm"> / month + GST · {CYCLE_LABEL[p.billing_cycle]}</span>
                {p.services.length > 0 && <span className="text-muted-foreground mt-1.5 block text-xs">Includes {p.services.join(", ")}</span>}
              </span>
            }
          />
        ))}
      </div>
      <FormError message={error} />
      <Continue pending={pending} onClick={() => void submit()} />
    </div>
  );
}

/* ---------------------------------------------------------------- 7. Pricing */

function Collapsible({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t first:border-t-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-5 py-4 text-left font-medium">
        {title}
        <ChevronDown className={cn("text-primary size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <div className="text-muted-foreground px-5 pb-4 text-sm">{children}</div>}
    </div>
  );
}

export function PriceLines({ quote }: { quote: NonNullable<SignupState["quote"]> }) {
  return (
    <div className="divide-y rounded-xl border">
      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div>
          <p className="font-medium">{quote.package_name}</p>
          <p className="text-muted-foreground text-sm">
            {formatINR(quote.monthly_fee, true)} / month × {quote.months} {quote.months === 1 ? "month" : "months"}
          </p>
        </div>
        <p className="font-semibold tabular-nums">{formatINR(quote.amount, true)}</p>
      </div>
      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div>
          <p className="font-medium">GST</p>
          <p className="text-muted-foreground text-sm">{quote.gst_rate}% on the professional fee</p>
        </div>
        <p className="font-semibold tabular-nums">{formatINR(quote.gst_amount, true)}</p>
      </div>
      {quote.backlog_months > 0 && (
        <div className="bg-muted/40 flex items-start justify-between gap-4 px-5 py-4">
          <div>
            <p className="font-medium">Catch-up of {quote.backlog_months} pending months</p>
            <p className="text-muted-foreground text-sm">Quoted separately once your accountant reviews the records.</p>
          </div>
          <p className="text-muted-foreground text-sm whitespace-nowrap">Not in total</p>
        </div>
      )}
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <p className="font-semibold">Total payable now</p>
        <p className="text-primary text-2xl font-semibold tabular-nums">{formatINR(quote.total, true)}</p>
      </div>
    </div>
  );
}

export function PricingStep({ state, onContinue }: { state: SignupState; onContinue: () => void }) {
  const [ack, setAck] = useState({ docs: false, billing: false });
  const quote = state.quote;
  if (!quote) return <Question title="Your price, itemised" hint="Choose a package first." />;
  const cycle = { monthly: "every month", quarterly: "every quarter", yearly: "every year" }[quote.billing_cycle];

  return (
    <div>
      <Question title="Your price, itemised" hint="Every charge is shown here. Nothing new appears at payment." />
      <PriceLines quote={quote} />
      <div className="mt-4 rounded-xl border">
        <Collapsible title="What's included" defaultOpen>
          <ul className="list-disc space-y-1 pl-5">
            {(quote.included.length ? quote.included : ["Monthly bookkeeping and reconciliation", "Compliance calendar and reminders"]).map((s) => (
              <li key={s}>{s}</li>
            ))}
            <li>A named, verified accountant, with a reviewer checking the work</li>
            <li>Your client portal for documents, approvals, messages and reports</li>
          </ul>
          {quote.scope_notes && <p className="mt-2">{quote.scope_notes}</p>}
        </Collapsible>
        <Collapsible title="What's not included">
          <ul className="list-disc space-y-1 pl-5">
            <li>Catch-up of pending months (quoted separately)</li>
            <li>Government fees, late fees and penalties, paid at actuals</li>
            <li>Statutory audit and services outside the package (quoted on request)</li>
          </ul>
        </Collapsible>
        <Collapsible title="Billing">
          You pay for the first {quote.months === 1 ? "month" : `${quote.months} months`} now, then {cycle} in advance. You can change package or cancel before the next billing period.
        </Collapsible>
      </div>
      <div className="mt-5 space-y-3">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="accent-primary mt-0.5 size-4" checked={ack.docs} onChange={(e) => setAck({ ...ack, docs: e.target.checked })} />
          I understand work starts once I&apos;ve shared the documents my accountant asks for.
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="accent-primary mt-0.5 size-4" checked={ack.billing} onChange={(e) => setAck({ ...ack, billing: e.target.checked })} />
          I understand the fee is billed {cycle} in advance, plus GST.
        </label>
      </div>
      <Continue disabled={!ack.docs || !ack.billing} onClick={onContinue}>
        Continue to payment
      </Continue>
      {(!ack.docs || !ack.billing) && <p className="text-muted-foreground mt-2 text-center text-xs">Tick both boxes to continue.</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- 8. Payment */

export function PaymentStep({
  state,
  paymentFailed,
  onPay,
  onTalk,
}: {
  state: SignupState;
  paymentFailed: boolean;
  onPay: () => Promise<void>;
  onTalk: (message: string | null) => Promise<void>;
}) {
  const [mode, setMode] = useState<"pay" | "talk">("pay");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(paymentFailed ? "The payment didn't go through. You haven't been charged. Try again, or talk to us first." : null);
  const quote = state.quote;

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      if (mode === "pay") await onPay();
      else await onTalk(message.trim() || null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
      setPending(false);
    }
  };

  return (
    <div>
      <Question title="How would you like to go ahead?" />
      <div className="grid gap-3" role="radiogroup">
        <ChoiceCard
          selected={mode === "pay"}
          onSelect={() => setMode("pay")}
          title="Pay now and get started"
          description="Your package is confirmed straight away and we assign your accountant."
          badge={quote ? <span className="ml-auto font-semibold tabular-nums">{formatINR(quote.total, true)}</span> : undefined}
        />
        <ChoiceCard
          selected={mode === "talk"}
          onSelect={() => setMode("talk")}
          title="Talk to us first"
          description="We call you within one working day to confirm the scope, then send you a proposal."
        />
      </div>
      {mode === "talk" && (
        <FormField id="message" label="Anything we should know?" hint="Optional" className="mt-4">
          <Textarea id="message" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Best time to call, questions about scope…" />
        </FormField>
      )}
      <FormError message={error} />
      <div className="mt-6 rounded-xl bg-[oklch(0.18_0.02_200)] p-5 text-white ring-1 ring-white/10">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold tracking-[0.16em] text-[oklch(0.8_0.12_175)] uppercase">{mode === "pay" ? "Paying now" : "Paying later"}</p>
          <p className="text-2xl font-semibold tabular-nums">{mode === "pay" && quote ? formatINR(quote.total, true) : "₹0"}</p>
        </div>
        <Button className="mt-4 h-12 w-full text-base" disabled={pending || (mode === "pay" && !quote)} onClick={() => void submit()}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {mode === "pay" ? (quote ? `Pay ${formatINR(quote.total, true)}` : "Choose a package first") : "Request a call"}
        </Button>
        {mode === "pay" && <p className="mt-3 text-center text-xs text-white/60">Secure payment by Easebuzz: UPI, cards and net banking.</p>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- 9. Documents */

const DOCS: { key: string; title: string; hint: string; category: "gst" | "bank_statement" | "other" }[] = [
  { key: "pan", title: "Company PAN card", hint: "Or the owner's PAN for a proprietorship.", category: "other" },
  { key: "gst", title: "GST registration certificate", hint: "If you're registered for GST.", category: "gst" },
  { key: "bank", title: "Latest bank statement", hint: "The last full month, for every business account.", category: "bank_statement" },
];

export function DocumentsStep({ banner, onFinish }: { banner: React.ReactNode; onFinish: () => Promise<void> }) {
  const [done, setDone] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const upload = async (key: string, category: (typeof DOCS)[number]["category"], file: File | undefined) => {
    if (!file) return;
    setBusy(key);
    setError(null);
    try {
      await clientPortalService.upload(file, { category });
      setDone((d) => ({ ...d, [key]: file.name }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't upload that file");
    } finally {
      setBusy(null);
    }
  };

  const finish = async () => {
    setFinishing(true);
    try {
      await onFinish();
    } catch {
      setFinishing(false);
    }
  };

  return (
    <div>
      {banner}
      <Question title="Share your documents" hint="Upload what you have now. Anything else can be added later from Documents." />
      <ul className="space-y-3">
        {DOCS.map((d) => (
          <li key={d.key} className="flex items-center gap-4 rounded-xl border p-4">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", done[d.key] ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground")}>
              {done[d.key] ? <CheckCircle2 className="size-5" aria-hidden /> : <FileUp className="size-5" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{d.title}</p>
              <p className="text-muted-foreground truncate text-sm">{done[d.key] ? `Uploaded: ${done[d.key]}` : d.hint}</p>
            </div>
            <label className={cn("border-input hover:bg-muted inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium", busy && "pointer-events-none opacity-60")}>
              {busy === d.key && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              {done[d.key] ? "Replace" : "Upload"}
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) => void upload(d.key, d.category, e.target.files?.[0])}
              />
            </label>
          </li>
        ))}
      </ul>
      <FormError message={error} />
      <Continue pending={finishing} onClick={() => void finish()}>
        {Object.keys(done).length ? "Go to my dashboard" : "Skip for now"}
      </Continue>
    </div>
  );
}
