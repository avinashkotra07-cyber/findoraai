"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiMatch } from "@/lib/api-client";

interface AnalyticsData {
  summary: {
    totalItems: number;
    recoveredItems: number;
    recoveryRate: number;
    verifiedQueue: number;
  };
  byCategory: Array<{ category: string; count: number }>;
  byZone: Array<{ zone: string; count: number }>;
}

export default function AdminConsolePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [queue, setQueue] = useState<ApiMatch[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [redeemMsg, setRedeemMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [qRes, aRes] = await Promise.all([
        apiFetch<{ queue: ApiMatch[] }>("/api/v1/admin/queue"),
        apiFetch<AnalyticsData>("/api/v1/admin/analytics"),
      ]);
      setQueue(qRes.queue);
      setAnalytics(aRes);
    } catch {
      // Handled by redirect if unauthorized
    }
  }, []);

  useEffect(() => {
    if (!loading && (!user || user.role !== "admin")) {
      router.push("/auth");
      return;
    }
    if (user?.role === "admin") {
      void loadData();
    }
  }, [user, loading, router, loadData]);

  const handleDecision = async (matchId: string, action: "approve" | "reject") => {
    setBusyId(matchId);
    try {
      await apiFetch(`/api/v1/admin/matches/${matchId}/${action}`, {
        method: "POST",
      });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemMsg(null);
    try {
      const res = await apiFetch<{ message: string }>(
        "/api/v1/admin/handover/redeem",
        {
          method: "POST",
          body: JSON.stringify({ pinCode: pinInput }),
        }
      );
      setRedeemMsg(res.message);
      setPinInput("");
      await loadData();
    } catch (err) {
      setRedeemMsg(err instanceof Error ? err.message : "Redemption failed.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Security Desk Console
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Review AI-verified claims, issue pickup PINs, and redeem handovers.
          </p>
        </div>

        {/* PIN Handover Redemption Form */}
        <form onSubmit={handleRedeem} className="flex items-center gap-2">
          <div className="relative">
            <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-cyan-400" />
            <input
              required
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter 6-digit PIN"
              className="font-mono-code w-44 rounded-xl border border-slate-700 bg-slate-900/90 py-2 pl-9 pr-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Complete Handover
          </button>
        </form>
      </div>

      {redeemMsg && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200"
        >
          {redeemMsg}
        </motion.p>
      )}

      {/* Analytics Row */}
      {analytics && (
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            {[
              { label: "Total Items", value: analytics.summary.totalItems },
              {
                label: "Recovery Rate",
                value: `${analytics.summary.recoveryRate}%`,
              },
              {
                label: "Recovered Items",
                value: analytics.summary.recoveredItems,
              },
              {
                label: "Verified Queue",
                value: analytics.summary.verifiedQueue,
              },
            ].map((stat) => (
              <div key={stat.label} className="glass-card rounded-3xl p-5">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
                <p className="font-display mt-2 text-3xl font-bold text-white">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="glass-card rounded-3xl p-5 lg:col-span-7">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Items by Category
            </p>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byCategory}>
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Verification Queue */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-white">
          Match Review Queue
        </h2>
        <div className="mt-4 space-y-4">
          {queue.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-400">
              No active matches in the review queue.
            </div>
          ) : (
            queue.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5"
              >
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-cyan-400" />
                    <span className="text-xs font-bold uppercase text-cyan-300">
                      {m.status}
                    </span>
                    <span className="font-mono-code text-xs text-slate-400">
                      • {Math.round(m.overallConfidence * 100)}% Confidence
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-lg font-bold text-white">
                    Lost: {m.lostItem.title} ↔ Found: {m.foundItem.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Found details: {m.foundItem.description}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  {m.handoverToken ? (
                    <span className="font-mono-code rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300">
                      PIN: {m.handoverToken.pinCode}
                    </span>
                  ) : (
                    <>
                      <button
                        disabled={busyId === m.id}
                        onClick={() => handleDecision(m.id, "approve")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        {busyId === m.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve &amp; Issue PIN
                      </button>
                      <button
                        disabled={busyId === m.id}
                        onClick={() => handleDecision(m.id, "reject")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
