import Link from "next/link";
import { LoginForm } from "./login-form";

export default function AuthPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Homeschool Town
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            Sign in
          </p>
        </div>
        <LoginForm />
        <p className="text-center text-xs text-black/50 dark:text-white/50">
          <Link href="/status" className="hover:underline">
            System Status
          </Link>
        </p>
      </div>
    </div>
  );
}