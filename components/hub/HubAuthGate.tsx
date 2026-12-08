"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Shield, Lock, ArrowRight } from "lucide-react";
import type { OperatorAuthStatus } from "@/lib/pipeline/auth";

export function HubAuthGate({ status }: { status: OperatorAuthStatus }) {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/pipeline/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Invalid operator key.");
      } else {
        window.location.reload();
      }
    } catch {
      setError("Could not reach the operator auth endpoint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 text-neutral-900">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-7 shadow-lg shadow-neutral-900/5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-900 text-white">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              FOMO Engine
            </p>
            <h1 className="text-lg font-bold tracking-tight">Marketing Hub Operator Access</h1>
          </div>
        </div>

        {status.mode === "unconfigured-production" ? (
          <div className="mt-6 space-y-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Fail-closed protection active</p>
              <p className="mt-1.5 leading-relaxed text-amber-900/90">
                Set <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">HUB_OPERATOR_KEY</code> in
                your production environment variables to unlock <code className="font-mono text-xs">/hub</code> and
                private pipeline APIs.
              </p>
            </div>
            <p className="text-xs leading-relaxed text-neutral-500">
              The public Authenticity Shield stays open and zero-tracking regardless of hub configuration.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <p className="text-sm leading-relaxed text-neutral-600">
              Enter your operator key to access cross-app funnel analytics, short links, campaigns, and captured leads.
            </p>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Operator key</span>
              <input
                type="password"
                required
                autoFocus
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Enter HUB_OPERATOR_KEY"
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
              />
            </label>
            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Unlock Marketing Hub"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-neutral-100 pt-4 text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-emerald-600" />
            Auth scoped off /check
          </span>
          <Link href="/check" className="font-medium text-neutral-700 underline underline-offset-2">
            Public Shield →
          </Link>
        </div>
      </div>
    </main>
  );
}
