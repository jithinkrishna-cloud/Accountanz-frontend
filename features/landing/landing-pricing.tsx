"use client";

import Link from "next/link";
import { LpTick } from "./landing-tick";
import { ROLE_NAME, usePublicContact, type PublicPackage } from "./landing-data";

const CYCLE: Record<PublicPackage["billing_cycle"], string> = { monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly" };

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Monthly or yearly view of the prices. Yearly is the monthly fee × 12 (no discount): it shows the cost of a year,
 * it doesn't change how a package is billed.
 */
export function PriceToggle({ yearly, onChange }: { yearly: boolean; onChange: (yearly: boolean) => void }) {
  return (
    <div className="lp-toggle-row">
      <div className="lp-toggle" role="group" aria-label="Show prices">
        {([false, true] as const).map((y) => (
          <button key={String(y)} type="button" aria-pressed={yearly === y} className="lp-toggle-btn" onClick={() => onChange(y)}>
            {y ? "Yearly" : "Monthly"}
          </button>
        ))}
      </div>
      {yearly && <p className="lp-toggle-note">Cost of 12 months. Each package is still billed as shown.</p>}
    </div>
  );
}

/** Every value in the order it first appears, cheapest package first, so the basics come before the extras. */
const union = (lists: string[][]) => [...new Set(lists.flat())];

function Mark({ on }: { on: boolean }) {
  return on ? (
    <>
      <LpTick />
      <span className="lp-sr">Included</span>
    </>
  ) : (
    <>
      <span className="lp-compare-no" aria-hidden>
        –
      </span>
      <span className="lp-sr">Not included</span>
    </>
  );
}

/**
 * Packages side by side: price, services, the team and scope. Built only from the package data on the cards above,
 * so it can never disagree with them.
 */
export function PackageCompare({ packages, portal, yearly = false }: { packages: PublicPackage[]; portal: string | null; yearly?: boolean }) {
  if (packages.length < 2) return null;
  const services = union(packages.map((p) => p.services));
  const roles = union(packages.map((p) => p.team_roles));
  const cols = packages.length + 1;
  const group = (label: string) => (
    <tr className="lp-compare-group">
      <th scope="colgroup" colSpan={cols}>
        <span className="lp-compare-group-label">{label}</span>
      </th>
    </tr>
  );

  return (
    <div className="lp-compare-block">
      <h3 className="lp-compare-title lp-display">Compare packages</h3>
      <div className="lp-compare-wrap" role="region" aria-label="Compare packages" tabIndex={0}>
        <table className="lp-compare">
          <thead>
            <tr>
              <th scope="col">
                <span className="lp-sr">What you get</span>
              </th>
              {packages.map((p) => (
                <th key={p.name} scope="col">
                  <span className="lp-compare-name">{p.name}</span>
                  <span className="lp-compare-price">{inr(yearly ? p.monthly_fee * 12 : p.monthly_fee)}</span>
                  <span className="lp-compare-per">{yearly ? "a year" : "a month"}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group("Billing")}
            <tr>
              <th scope="row">Billed</th>
              {packages.map((p) => (
                <td key={p.name}>{CYCLE[p.billing_cycle]}</td>
              ))}
            </tr>

            {services.length > 0 && (
              <>
                {group("Services")}
                {services.map((s) => (
                  <tr key={s}>
                    <th scope="row">{s}</th>
                    {packages.map((p) => (
                      <td key={p.name}>
                        <Mark on={p.services.includes(s)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </>
            )}

            {roles.length > 0 && (
              <>
                {group("Your team")}
                {roles.map((r) => (
                  <tr key={r}>
                    <th scope="row">{ROLE_NAME[r] ?? r}</th>
                    {packages.map((p) => (
                      <td key={p.name}>
                        <Mark on={p.team_roles.includes(r)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </>
            )}

            {packages.some((p) => p.scope_notes) && (
              <>
                {group("Scope")}
                <tr>
                  <th scope="row">What&apos;s covered</th>
                  {packages.map((p) => (
                    <td key={p.name} className="lp-compare-scope">
                      {p.scope_notes ?? "–"}
                    </td>
                  ))}
                </tr>
              </>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td />
              {packages.map((p) => (
                <td key={p.name}>
                  <Link href={portal ?? "/register"} className="lp-btn lp-btnGhost lp-btnSmall">
                    {portal ? "Open your portal" : `Start with ${p.name}`}
                  </Link>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="lp-compare-note">{yearly ? "Yearly prices are 12 × the monthly fee, plus GST." : "Prices are per month, plus GST."}</p>
    </div>
  );
}

/** Sales and support contact, from the firm details in Settings. Missing details are left out, never invented. */
export function ContactSales({ portal }: { portal: string | null }) {
  const { data } = usePublicContact();
  const phoneHref = data?.phone ? `tel:${data.phone.replace(/[^\d+]/g, "")}` : null;
  const ways = [
    data?.email && { label: "Email us", value: data.email, href: `mailto:${data.email}` },
    data?.phone && phoneHref && { label: "Call us", value: data.phone, href: phoneHref },
  ].filter(Boolean) as { label: string; value: string; href: string }[];

  return (
    <div id="contact" className="lp-contact">
      <div className="lp-contact-text">
        <h3 className="lp-contact-title lp-display">Not sure which package fits?</h3>
        <p className="lp-contact-sub">
          Tell us how many transactions, bank accounts and branches you have, and we&apos;ll suggest a package. Already a client? Message your
          team from your portal for help with your account.
        </p>
      </div>
      <ul className="lp-contact-ways">
        {ways.map((w) => (
          <li key={w.label}>
            <a href={w.href} className="lp-contact-way">
              <span className="lp-contact-label">{w.label}</span>
              <span className="lp-contact-value">{w.value}</span>
            </a>
          </li>
        ))}
        <li>
          <Link href={portal ?? "/login"} className="lp-contact-way">
            <span className="lp-contact-label">{portal ? "Your portal" : "Already a client?"}</span>
            <span className="lp-contact-value">{portal ? "Message your team" : "Sign in to message your team"}</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

