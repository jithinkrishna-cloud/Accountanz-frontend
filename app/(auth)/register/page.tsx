import { Suspense } from "react";
import { SignupWizard } from "@/features/signup/components/signup-wizard";

export default function RegisterPage() {
  return (
    <Suspense>
      <SignupWizard />
    </Suspense>
  );
}
