"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  MapPin,
  PackageSearch,
  PlusCircle,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiItem, ApiMatch } from "@/lib/api-client";

const STATUS_BADGE: Record<string, string> = {
  open: "bg-slate-700/50 text-slate-200",
  matched: "bg-indigo-500/20 text-indigo-300 border border-indigo-400/30",
  pending_pickup: "bg-cyan-500/20 text-cyan-300 border border-cyan-400/30",
  recovered: "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30",
  suggested: "bg-indigo-500/20 text-indigo-300",
  verifying: "bg-amber-500/20 text-amber-300",
  verified: "bg-violet-500/20 text-violet-300",
  approved: "bg-emerald-500/20 text-emerald-300",
  rejected: "bg-rose-500/20 text-rose-300",
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [items, setItems] = useState<ApiItem[]>([]);
  const [matches, setMatches] = useState<ApiMatch[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth");
      return;
    }
    if (!user) return;

    Promise.all([
      apiFetch<{ items: ApiItem[] }>("/api/v1/items?mine=true"),
      apiFetch<{ matches: ApiMatch[] }>("/api/v1/matches"),
    ])
      .then(([itemsRes, matchesRes]) => {
        setItems(itemsRes.items);
        setMatches(matchesRes.matches);
      })
      .catch(() => {})
      .finally(() => setFetching(false));
  }, [user, loading, router]);

  if (loading || fetching) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="glass-card h-28 animate-pulse rounded-3xl"
            />
          ))}
        </div>
      </div>
    );
  }

  const recoveredCount = items.filter((i) => i.status === "recovered").length;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your reported items, AI match candidates, and pickup passes.
          </p>
        </div>

        <Link href="/report">
          <motion.span
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25"
          >
            <PlusCircle className="h-4 w-4" />
            New Lost / Found Report
          </motion.span>
        </Link>
      </div>

      {/* KPI Row */}
      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {[
          {
            label: "My Active Reports",
            value: items.length,
            icon: PackageSearch,
            color: "text-indigo-400",
          },
          {
            label: "AI Match Candidates",
            value: matches.length,
            icon: BrainCircuit,
            color: "text-cyan-400",
          },
          {
            label: "Recovered Items",
            value: recoveredCount,
            icon: CheckCircle2,
            color: "text-emerald-400",
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className="glass-card rounded-3xl p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </span>
                <Icon className={`h-5 w-5 ${kpi.color}`} />
              </div>
              <p className="font-display mt-3 text-4xl font-bold text-white">
                {kpi.value}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* AI Matches Section */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-white">
          AI-Detected Matches
        </h2>

        {matches.length === 0 ? (
          <div className="glass-card mt-4 rounded-3xl p-8 text-center">
            <BrainCircuit className="mx-auto h-10 w-10 text-slate-500" />
            <p className="mt-3 text-sm text-slate-300">
              No AI matches detected yet. Submit a report and our agent will
              continuously scan incoming items.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {matches.map((match, idx) => (
              <motion.div
                key={match.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.07 }}
                className="glass-card glass-card-hover rounded-3xl p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase ${
                      STATUS_BADGE[match.status] ?? "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {match.status.replace("_", " ")}
                  </span>
                  <span className="font-mono-code text-sm font-bold text-cyan-300">
                    {Math.round(match.overallConfidence * 100)}% Confidence
                  </span>
                </div>

                <h3 className="font-display mt-4 text-lg font-bold text-white">
                  {match.lostItem.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {match.matchReasoning}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    {match.handoverToken
                      ? `PIN: ${match.handoverToken.pinCode}`
                      : "Privacy-masked until verified"}
                  </span>

                  <Link href={`/matches/${match.id}`}>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/20 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30">
                      Open Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Reported Items List */}
      <section className="mt-12">
        <h2 className="font-display text-xl font-bold text-white">
          My Reported Items
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="glass-card rounded-3xl p-5"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                    item.type === "lost"
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {item.type}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    STATUS_BADGE[item.status] ?? "bg-slate-800 text-slate-300"
                  }`}
                >
                  {item.status.replace("_", " ")}
                </span>
              </div>

              <h3 className="font-display mt-3 text-base font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                {item.description}
              </p>

              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  {item.zone?.name ?? "Campus"}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(item.occurredAt).toLocaleDateString()}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
