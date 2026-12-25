"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { PublicHeader, Footer } from "@/components/layout";
import { Card } from "@/components/ui";
import { authApi } from "@/lib/api";
function Inner() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  useEffect(() => {
    if (!token) { setStatus("error"); return; }
    authApi.verifyEmail(token).then(() => {
      setStatus("ok");
      router.replace("/dashboard");
    }).catch(() => setStatus("error"));
  }, [token, router]);
  return (
    <Card className="w-full text-center">
      <h1 className="text-2xl font-extrabold">Email verification</h1>
      <p className="mt-3 text-sm">{status === "loading" ? "Verifying your email…" : status === "ok" ? "✓ Your email is verified. Taking you to your dashboard…" : "This verification link is invalid or has expired. Register again or log in and check your email for a new link."}</p>
    </Card>
  );
}
export default function VerifyEmailPage() {
  return <div className="min-h-screen"><PublicHeader /><main className="mx-auto flex max-w-md px-4 py-16"><Suspense fallback={<p>Loading…</p>}><Inner /></Suspense></main><Footer /></div>;
}
