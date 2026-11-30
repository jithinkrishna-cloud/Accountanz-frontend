import { BookCheck, ListChecks, ScanText, Upload, UserCheck, type LucideIcon } from "lucide-react";

/*
 * AI-assisted bookkeeping, as it works today: JournL AI reads purchase bills and sales invoices, Accountanz checks the
 * reading with fixed rules, and a bookkeeper reviews and verifies it before it is entered in the client's JournL.
 * Keep the copy to what is built: no AI reconciliation, categorisation, reports or automatic posting.
 */

type Step = { icon: LucideIcon; name: string; who: string; what: string; tone?: "ai" | "human" };

const FLOW: Step[] = [
  { icon: Upload, name: "Document upload", who: "You", what: "Purchase bills and sales invoices, as PDF or image." },
  { icon: ScanText, name: "AI invoice reading", who: "JournL AI", what: "Supplier, invoice number, dates, amounts, GST and items.", tone: "ai" },
  { icon: ListChecks, name: "Automated checks", who: "Accountanz", what: "Missing fields, duplicates, GST maths, GSTIN and dates." },
  { icon: UserCheck, name: "Accountant review", who: "Your bookkeeper", what: "Checks every field against the bill, corrects it and approves it.", tone: "human" },
  { icon: BookCheck, name: "Verified accounting data", who: "Ready for your books", what: "Entered in your JournL by your team." },
];

const FEATURES = [
  {
    name: "AI-powered invoice reading",
    text: "Upload purchase bills and sales invoices. JournL AI reads the documents and extracts key information, including supplier details, invoice numbers, dates, amounts, GST, line items and ledger suggestions.",
  },
  {
    name: "Automated validation",
    text: "Accountanz automatically checks extracted information for missing fields, duplicate invoices, GST calculation mismatches, GSTIN issues and date-related inconsistencies.",
  },
  {
    name: "Human accountant review",
    text: "Our bookkeepers review the extracted data, correct errors, validate the information and approve it before it moves forward. AI assists our team; it never replaces professional accounting review.",
  },
  {
    name: "Seamless JournL workflow",
    text: "Documents are processed and verified by our team before accounting data is entered into JournL. Our team handles the bookkeeping workflow on your behalf.",
  },
];

export function LandingAi() {
  return (
    <section id="ai-bookkeeping" className="lp-band lp-band-white" aria-labelledby="ai-title">
      <div className="lp-wrap">
        <div className="lp-head">
          <h2 id="ai-title" className="lp-h2 lp-display">AI-powered bookkeeping. Human-verified accuracy.</h2>
          <p className="lp-sub">
            We combine intelligent invoice reading with experienced accounting professionals to make bookkeeping faster, more accurate and more efficient.
          </p>
        </div>

        <ol className="lp-ai-flow" aria-label="How an invoice is processed">
          {FLOW.map((s) => {
            const Icon = s.icon;
            return (
              <li key={s.name} className={`lp-ai-step ${s.tone ? `lp-ai-${s.tone}` : ""}`}>
                <span className="lp-ai-node" aria-hidden>
                  <Icon strokeWidth={1.75} />
                </span>
                <p className="lp-ai-who">{s.who}</p>
                <h3 className="lp-ai-name lp-display">{s.name}</h3>
                <p className="lp-ai-what">{s.what}</p>
              </li>
            );
          })}
        </ol>

        <div className="lp-ai-body">
          <ul className="lp-service-list">
            {FEATURES.map((f) => (
              <li key={f.name} className="lp-service">
                <h3 className="lp-h3 lp-display">{f.name}</h3>
                <p>{f.text}</p>
              </li>
            ))}
          </ul>
          <aside className="lp-ai-trust" aria-label="Who is responsible for your books">
            <p className="lp-ai-trustLine lp-display">
              <span>AI does the reading.</span>
              <span>Our accountants do the reviewing.</span>
              <span>You get professionally managed books.</span>
            </p>
            <p className="lp-ai-trustText">
              Your financial records are handled by a dedicated accounting team. AI helps our professionals process documents efficiently, while human
              review and approval remain part of the workflow.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
