"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, GraduationCap, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { myProfileService } from "../services/staff-service";
import type { Qualification } from "../types/staff.types";
import { qualificationLine } from "./staff-people-cards";

const profileKey = ["team", "me", "profile"] as const;

/** An accountant's own qualifications, certificates and experience. Clients see the ones an admin has verified. */
export function MyProfile() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: profileKey, queryFn: myProfileService.get });
  const [adding, setAdding] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: profileKey });

  const remove = useMutation({ mutationFn: myProfileService.removeQualification, onSuccess: refresh });
  const onRemove = async (q: Qualification) => {
    if (!window.confirm(`Remove ${q.title}?`)) return;
    try {
      await remove.mutateAsync(q.id);
      toast.success(`${q.title} removed`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't remove it");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Add your qualifications and certificates. Once an admin verifies them, your clients see them on their team page."
      />
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <>
          <ExperienceCard key={data.experience_years ?? "none"} value={data.experience_years} onSaved={refresh} />
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="size-4" aria-hidden /> Qualifications
              </CardTitle>
              <Button size="sm" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden /> Add qualification
              </Button>
            </CardHeader>
            <CardContent>
              {!data.qualifications.length ? (
                <p className="text-muted-foreground text-sm">Nothing added yet. Add degrees, memberships (CA, CMA, CS) and certifications.</p>
              ) : (
                <ul className="divide-y">
                  {data.qualifications.map((q) => (
                    <li key={q.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          {q.title} <StatusBadge status={q.status} label={q.status === "pending" ? "Awaiting verification" : undefined} />
                        </p>
                        {qualificationLine(q) && <p className="text-muted-foreground text-sm">{qualificationLine(q)}</p>}
                        {q.status === "rejected" && q.review_note && <p className="text-destructive text-sm">Rejected: {q.review_note}</p>}
                        {q.has_certificate && (
                          <a
                            href={myProfileService.certificateUrl(q.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary inline-flex items-center gap-1 text-sm hover:underline"
                          >
                            View certificate <ExternalLink className="size-3.5" aria-hidden />
                          </a>
                        )}
                      </div>
                      <Button size="sm" variant="ghost" aria-label={`Remove ${q.title}`} disabled={remove.isPending} onClick={() => void onRemove(q)}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
      {adding && <AddQualificationDialog onClose={() => setAdding(false)} onSaved={refresh} />}
    </div>
  );
}

function ExperienceCard({ value, onSaved }: { value: number | null; onSaved: () => void }) {
  const [years, setYears] = useState(value == null ? "" : String(value));
  const save = useMutation({ mutationFn: myProfileService.setExperience, onSuccess: onSaved });
  const parsed = years.trim() === "" ? null : Number(years);
  const invalid = parsed != null && (!Number.isInteger(parsed) || parsed < 0 || parsed > 60);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalid) return;
    try {
      await save.mutateAsync(parsed);
      toast.success("Experience saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Experience</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void onSubmit(e)} className="flex flex-wrap items-end gap-3" noValidate>
          <FormField id="experience_years" label="Years of accounting experience" error={invalid ? "Enter whole years, 0 to 60" : undefined} className="w-60">
            <Input id="experience_years" type="number" inputMode="numeric" min={0} max={60} value={years} onChange={(e) => setYears(e.target.value)} />
          </FormField>
          <SubmitButton pending={save.isPending} disabled={invalid || parsed === value}>
            Save
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

function AddQualificationDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const add = useMutation({ mutationFn: myProfileService.addQualification, onSuccess: onSaved });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (String(form.get("title") ?? "").trim().length < 2) {
      setErrors({ title: "Enter the qualification" });
      return;
    }
    for (const k of ["issued_by", "membership_no", "year_obtained"]) if (!String(form.get(k) ?? "").trim()) form.delete(k);
    const file = form.get("certificate");
    if (file instanceof File && file.size === 0) form.delete("certificate");
    try {
      await add.mutateAsync(form);
      toast.success("Added. An admin will verify it.");
      onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, v?.[0] ?? ""])));
      } else toast.error(err instanceof ApiError ? err.message : "Couldn't add it");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add qualification</DialogTitle>
          <DialogDescription>Upload the certificate so an admin can verify it. Clients only see verified qualifications.</DialogDescription>
        </DialogHeader>
        <form id="qualification-form" onSubmit={(e) => void onSubmit(e)} className="grid gap-4 sm:grid-cols-2" noValidate>
          <FormField id="title" label="Qualification" error={errors.title} className="sm:col-span-2">
            <Input id="title" name="title" placeholder="Chartered Accountant (CA)" maxLength={120} />
          </FormField>
          <FormField id="issued_by" label="Issued by" error={errors.issued_by}>
            <Input id="issued_by" name="issued_by" placeholder="ICAI" maxLength={150} />
          </FormField>
          <FormField id="membership_no" label="Membership / certificate no." error={errors.membership_no}>
            <Input id="membership_no" name="membership_no" maxLength={50} />
          </FormField>
          <FormField id="year_obtained" label="Year obtained" error={errors.year_obtained}>
            <Input id="year_obtained" name="year_obtained" type="number" inputMode="numeric" min={1950} max={new Date().getFullYear()} />
          </FormField>
          <FormField id="certificate" label="Certificate" hint="PDF, PNG or JPG, up to 10 MB." error={errors.certificate}>
            <Input id="certificate" name="certificate" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton form="qualification-form" pending={add.isPending}>
            Add
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
