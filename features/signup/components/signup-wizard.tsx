"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SESSION_KEY, useLogout, useSession } from "@/features/auth/hooks/use-session";
import { PORTAL_HOME } from "@/lib/constants";
import { formatINR } from "@/lib/format";
import { signupService } from "../signup-service";
import type { SignupAnswers, SignupState } from "../types";
import { SignupShell } from "./signup-shell";
import { AccountStep, BooksStep, CompanyStep, DocumentsStep, PackageStep, PaymentStep, PricingStep, SizeStep, StructureStep } from "./signup-steps";

const SIGNUP_KEY = ["app", "signup"] as const;

/** Compact price summary for the left panel on the pricing and payment steps. */
function PriceAside({ quote }: { quote: NonNullable<SignupState["quote"]> }) {
  return (
    <>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-[oklch(0.8_0.12_175)] uppercase">Your price</p>
      <dl className="mt-3 divide-y divide-white/10 text-sm">
        <div className="flex justify-between py-2.5">
          <dt className="text-white/80">
            {quote.package_name} · {quote.months} {quote.months === 1 ? "month" : "months"}
          </dt>
          <dd className="font-semibold tabular-nums">{formatINR(quote.amount, true)}</dd>
        </div>
        <div className="flex justify-between py-2.5">
          <dt className="text-white/80">GST {quote.gst_rate}%</dt>
          <dd className="font-semibold tabular-nums">{formatINR(quote.gst_amount, true)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-3">
          <dt className="font-semibold">Total payable</dt>
          <dd className="text-2xl font-semibold text-[oklch(0.78_0.13_175)] tabular-nums">{formatINR(quote.total, true)}</dd>
        </div>
      </dl>
    </>
  );
}

/**
 * The self-serve signup: account first (so answers are saved as they go), then the business, a package, an
 * itemised price, payment (or "talk to us first") and documents. Resumes at the furthest step reached.
 */
export function SignupWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const session = useSession();
  const logout = useLogout();
  const user = session.data;
  const isClient = user?.portal === "app";
  const payment = params.get("payment"); // back from Easebuzz: success | failed | pending | invalid

  const signup = useQuery({ queryKey: SIGNUP_KEY, queryFn: signupService.get, enabled: isClient, retry: false });
  const [chosenStep, setStep] = useState<number | null>(null);
  const [chosenOutcome, setOutcome] = useState<"paid" | "talk" | null>(null);

  // Where to start: back from paying, or where they left off. Their own navigation (chosenStep) wins after that.
  const paid = payment === "success" || (payment === "pending" && signup.data?.invoice?.status === "paid");
  const outcome = chosenOutcome ?? (paid ? "paid" : null);
  const startStep = !signup.data ? null : paid ? 9 : payment ? 8 : Math.min(Math.max(signup.data.step, 2), 9);
  const step = chosenStep ?? startStep;
  const finished = Boolean(signup.data?.completed && !payment && chosenStep === null);

  // Signed in to another portal: nothing to sign up for.
  useEffect(() => {
    if (user && !isClient) router.replace(PORTAL_HOME[user.portal]);
  }, [user, isClient, router]);

  // Already finished: nothing left to do here.
  useEffect(() => {
    if (finished) router.replace("/app/dashboard");
  }, [finished, router]);

  // A signed-in client whose company predates the wizard has no signup: send them to the portal.
  useEffect(() => {
    if (signup.error) router.replace("/app/dashboard");
  }, [signup.error, router]);

  const apply = (s: SignupState) => qc.setQueryData(SIGNUP_KEY, s);
  const save = async (a: SignupAnswers) => {
    apply(await signupService.save(a));
    setStep(a.step + 1);
  };

  if (session.isLoading || (isClient && (signup.isLoading || step === null || finished))) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-10">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  // Step 1: no account yet.
  if (!user) {
    return (
      <SignupShell step={1} reached={1}>
        <AccountStep
          onSubmit={async (v) => {
            const u = await signupService.createAccount(v);
            qc.setQueryData(SESSION_KEY, u);
            await qc.invalidateQueries({ queryKey: SIGNUP_KEY });
          }}
        />
      </SignupShell>
    );
  }

  const s = signup.data;
  if (!s || step === null) return null;
  const reached = Math.max(s.step, step);
  const footer = (
    <>
      <span>{s.reference}</span>
      <button type="button" className="hover:text-white" onClick={() => logout.mutate()}>
        Sign out
      </button>
    </>
  );
  const shell = (children: React.ReactNode, opts: { back?: boolean } = {}) => (
    <SignupShell
      step={step}
      reached={outcome ? 9 : reached}
      onJump={outcome ? undefined : setStep}
      onBack={opts.back !== false && step > 2 && !outcome ? () => setStep(step - 1) : undefined}
      aside={(step === 7 || step === 8) && s.quote ? <PriceAside quote={s.quote} /> : undefined}
      footer={footer}
    >
      {children}
    </SignupShell>
  );

  switch (step) {
    case 2:
      return shell(<StructureStep initial={s.company.business_type} onSubmit={save} />);
    case 3:
      return shell(<CompanyStep state={s} onSubmit={save} />);
    case 4:
      return shell(<SizeStep state={s} onSubmit={save} />);
    case 5:
      return shell(<BooksStep state={s} onSubmit={save} />);
    case 6:
      return shell(
        <PackageStep
          state={s}
          onSubmit={async (id) => {
            apply(await signupService.choosePackage(id));
            setStep(7);
          }}
        />,
      );
    case 7:
      return shell(<PricingStep state={s} onContinue={() => setStep(8)} />);
    case 8:
      return shell(
        <PaymentStep
          state={s}
          paymentFailed={payment === "failed" || payment === "invalid"}
          onPay={async () => {
            const { url } = await signupService.pay();
            window.location.assign(url);
          }}
          onTalk={async (message) => {
            apply(await signupService.talkToUs(message));
            setOutcome("talk");
            setStep(9);
          }}
        />,
      );
    default:
      return shell(
        <DocumentsStep
          banner={
            outcome === "paid" ? (
              <div className="mb-6 flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
                <div>
                  <p className="font-medium">Payment received. Your package is confirmed.</p>
                  <p className="text-sm">We&apos;re assigning your accountant now. You&apos;ll get an email when your team is ready.</p>
                </div>
              </div>
            ) : outcome === "talk" ? (
              <div className="mb-6 flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-800">
                <Clock className="mt-0.5 size-5 shrink-0" aria-hidden />
                <div>
                  <p className="font-medium">Thanks. We&apos;ll call you within one working day.</p>
                  <p className="text-sm">We&apos;ll confirm the scope with you and send a proposal you can accept online.</p>
                </div>
              </div>
            ) : null
          }
          onFinish={async () => {
            await signupService.finish();
            await qc.invalidateQueries({ queryKey: ["app"] });
            router.replace("/app/dashboard");
          }}
        />,
        { back: false },
      );
  }
}
