"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiMatch } from "@/lib/api-client";

interface ChallengeQuestion {
  id: string;
  question: string;
}

export default function MatchStudioPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();

  const [match, setMatch] = useState<ApiMatch | null>(null);
  const [questions, setQuestions] = useState<ChallengeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    score: number;
    summary: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMatch = useCallback(async () => {
    try {
      const data = await apiFetch<{ match: ApiMatch }>(`/api/v1/matches/${id}`);
      setMatch(data.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load match.");
    }
  }, [id]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth");
      return;
    }
    if (user) void loadMatch();
  }, [user, loading, router, loadMatch]);

  const startVerification = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ questions: ChallengeQuestion[] }>(
        `/api/v1/verifications/matches/${id}/start`,
        { method: "POST" }
      );
      setQuestions(res.questions);
      await loadMatch();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start verification."
      );
    } finally {
      setBusy(false);
    }
  };

  const submitAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        result: { passed: boolean; score: number; summary: string };
      }>(`/api/v1/verifications/matches/${id}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setFeedback(res.result);
      setQuestions([]);
      await loadMatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!match) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        {error ? (
          <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
            {error}
          </p>
        ) : (
          <div className="glass-card h-64 animate-pulse rounded-3xl" />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        {/* Left: Match Confidence & Details */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-3xl p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              AI Match Score
            </span>
            <span className="font-mono-code rounded-lg bg-indigo-500/20 px-2.5 py-1 text-sm font-bold text-indigo-200">
              {Math.round(match.overallConfidence * 100)}%
            </span>
          </div>

          <h1 className="font-display mt-4 text-2xl font-bold text-white">
            {match.lostItem.title}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {match.matchReasoning}
          </p>

          <div className="mt-6 space-y-3 border-t border-slate-800 pt-5 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>Semantic Similarity</span>
              <span className="font-mono-code text-cyan-300">
                {Math.round(match.similarityScore * 100)}%
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Location &amp; Time Proximity</span>
              <span className="font-mono-code text-emerald-300">
                {Math.round(match.spatiotemporalScore * 100)}%
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Found At</span>
              <span className="flex items-center gap-1 text-slate-200">
                <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                {match.foundItem.zone?.name ?? "Campus"}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Right: Verification Challenge or Pickup Pass */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="glass-card rounded-3xl p-6 lg:col-span-7"
        >
          {match.handoverToken ? (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                <QrCode className="h-7 w-7" />
              </div>
              <h2 className="font-display mt-4 text-2xl font-bold text-white">
                Digital Pickup Pass Ready
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Present this one-time PIN at{" "}
                <span className="text-cyan-300">
                  {match.foundItem.zone?.name} (
                  {match.foundItem.zone?.deskLocation})
                </span>
              </p>

              <div className="mx-auto mt-6 max-w-xs rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-5">
                <p className="text-[11px] uppercase tracking-widest text-slate-400">
                  One-Time 6-Digit PIN
                </p>
                <p className="font-mono-code mt-2 text-4xl font-extrabold tracking-[0.25em] text-emerald-400">
                  {match.handoverToken.pinCode}
                </p>
                <p className="font-mono-code mt-3 truncate text-[10px] text-slate-500">
                  QR: {match.handoverToken.qrPayload}
                </p>
              </div>
            </div>
          ) : questions.length > 0 ? (
            <form onSubmit={submitAnswers} className="space-y-4">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-cyan-400" />
                <h2 className="font-display text-lg font-bold text-white">
                  AI Ownership Challenge
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Answer these questions based on your item&apos;s hidden details.
              </p>

              {questions.map((q) => (
                <div key={q.id}>
                  <label className="mb-1.5 block text-xs font-medium text-slate-200">
                    {q.question}
                  </label>
                  <input
                    required
                    value={answers[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Your answer..."
                    className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              ))}

              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={busy}
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 py-3 text-sm font-semibold text-white"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Answers for AI Grading
              </motion.button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-6 w-6 text-indigo-400" />
                <h2 className="font-display text-xl font-bold text-white">
                  Ownership Verification
                </h2>
              </div>

              <p className="text-sm text-slate-300">
                Current Status:{" "}
                <span className="font-semibold uppercase text-cyan-300">
                  {match.status}
                </span>
              </p>

              {feedback && (
                <div
                  className={`rounded-2xl border p-4 text-xs ${
                    feedback.passed
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {feedback.passed ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    AI Verification Score: {Math.round(feedback.score * 100)}%
                  </div>
                  <p className="mt-1">{feedback.summary}</p>
                </div>
              )}

              {(match.status === "suggested" || match.status === "verifying") && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={busy}
                  onClick={startVerification}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Start AI Verification Questions
                </motion.button>
              )}

              {match.status === "verified" && (
                <p className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4 text-xs text-violet-200">
                  Ownership verified! Awaiting final Security Desk approval to
                  issue your pickup PIN.
                </p>
              )}
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
        </motion.div>
      </div>
    </div>
  );
}
