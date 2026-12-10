"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  MapPin,
  QrCode,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Multimodal Capture",
    desc: "Upload a photo & brief note. Findora AI extracts category, brand, color, and hidden distinguishing marks.",
    icon: ScanSearch,
    accent: "from-indigo-500 to-blue-500",
  },
  {
    step: "02",
    title: "Autonomous Matching",
    desc: "Vector embeddings + campus zone & time-decay scoring autonomously link lost and found reports.",
    icon: BrainCircuit,
    accent: "from-cyan-500 to-teal-400",
  },
  {
    step: "03",
    title: "AI Ownership Challenge",
    desc: "Found-item photos stay masked while our agent asks targeted questions only the true owner can answer.",
    icon: ShieldCheck,
    accent: "from-violet-500 to-purple-500",
  },
  {
    step: "04",
    title: "QR / PIN Desk Handover",
    desc: "Security desk approves the verified claim and issues a one-time 6-digit PIN & QR pass for pickup.",
    icon: QrCode,
    accent: "from-emerald-500 to-green-400",
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6">
      {/* Hero Section */}
      <section className="grid items-center gap-12 py-8 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            Autonomous Agentic Lost &amp; Found Platform
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-display mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-6xl"
          >
            Reuniting Lost Belongings with{" "}
            <span className="gradient-text">Agentic AI</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
          >
            Stop digging through spreadsheets and lost-and-found bins. Findora
            AI analyzes images, descriptions, timestamps, and campus zones to
            autonomously match items, verify true ownership, and issue secure
            QR/PIN pickup passes.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <Link href={user ? "/report" : "/auth"}>
              <motion.span
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25"
              >
                {user ? "Report Lost / Found Item" : "Get Started Free"}
                <ArrowRight className="h-4 w-4" />
              </motion.span>
            </Link>

            <Link href={user ? "/dashboard" : "/auth"}>
              <motion.span
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 backdrop-blur-md hover:border-cyan-400/50"
              >
                Open Command Center
              </motion.span>
            </Link>
          </motion.div>

          {/* Animated Stats Strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.7 }}
            className="mt-12 grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-8"
          >
            {[
              { label: "Match Precision", value: "94.8%" },
              { label: "Avg. Verification", value: "< 45s" },
              { label: "Privacy Masking", value: "100%" },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Interactive Live Agentic Simulation Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="lg:col-span-5"
        >
          <div className="glass-card relative overflow-hidden rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Live Agent Pipeline
              </span>
              <span className="font-mono-code rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                96% Match
              </span>
            </div>

            <div className="space-y-3">
              <motion.div
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="rounded-2xl border border-slate-700/50 bg-slate-900/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                    Lost Report
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3 text-cyan-400" /> Main Library
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  Silver MacBook Pro 14&quot;
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  &ldquo;Left near 2nd floor study pods, has a blue rocket
                  sticker.&rdquo;
                </p>
              </motion.div>

              <div className="flex items-center justify-center py-1">
                <div className="flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-medium text-indigo-200">
                  <BrainCircuit className="h-3.5 w-3.5 text-cyan-400" />
                  Vector + Spatiotemporal Match
                </div>
              </div>

              <motion.div
                animate={{ y: [0, 3, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                    Found Item (Masked)
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Ownership Verified
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  Pickup PIN Issued:{" "}
                  <span className="font-mono-code text-cyan-300">482910</span>
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Ready at Ground Floor Reception Desk
                </p>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Scroll-Triggered Workflow Section */}
      <section className="mt-16">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            How the Agentic Workflow Works
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400 sm:text-base">
            Every lost and found report is processed autonomously from intake to
            verified physical handover.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.1 }}
                whileHover={{ y: -6 }}
                className="glass-card glass-card-hover rounded-3xl p-6"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${item.accent} shadow-lg`}
                  >
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <span className="font-mono-code text-xs font-bold text-slate-500">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-display mt-5 text-lg font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
