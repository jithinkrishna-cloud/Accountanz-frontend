import { api } from "@/lib/api-client";
import type { SessionUser } from "@/types/auth";
import type { SignupAnswers, SignupState } from "./types";

export const signupService = {
  /** Step 1: creates the owner's account (and signs them in). */
  createAccount: (body: { fullName: string; email: string; phone: string; password: string }) =>
    api<{ user: SessionUser }>("/auth/signup", { method: "POST", body, noRefresh: true }).then((r) => r.user),
  get: () => api<SignupState>("/app/signup"),
  save: (body: SignupAnswers) => api<SignupState>("/app/signup", { method: "PUT", body }),
  choosePackage: (package_id: number) => api<SignupState>("/app/signup/package", { method: "PUT", body: { package_id } }),
  /** Raises the invoice and returns the Easebuzz checkout URL. */
  pay: () => api<{ url: string }>("/app/signup/pay", { method: "POST", body: { acknowledged: true } }),
  talkToUs: (message: string | null) => api<SignupState>("/app/signup/talk-to-us", { method: "POST", body: { message } }),
  finish: () => api<{ ok: true }>("/app/signup/finish", { method: "POST" }),
};
