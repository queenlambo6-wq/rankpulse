import { SignIn } from "@clerk/nextjs";
import Link from "next/link";

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-light-background flex flex-col items-center justify-center p-4">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              insights
            </span>
          </div>
          <div className="flex flex-col text-left">
            <span className="font-headline text-headline-sm text-light-on-surface leading-tight">
              RankPulse
            </span>
            <span className="font-label text-label-sm text-light-primary leading-tight">
              Enterprise SEO Suite
            </span>
          </div>
        </Link>
        <p className="font-body text-body-sm text-light-on-surface-variant max-w-sm">
          Sign in with your Google account or email to save projects, track keywords, and access your workspace.
        </p>
      </div>

      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/"
      />
    </div>
  );
}
