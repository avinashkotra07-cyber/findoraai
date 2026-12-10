"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiZone } from "@/lib/api-client";

export default function ReportPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [zones, setZones] = useState<ApiZone[]>([]);

  const [type, setType] = useState<"lost" | "found">("lost");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("other");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [occurredAt, setOccurredAt] = useState(
    new Date().toISOString().slice(0, 16)
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiTags, setAiTags] = useState<string[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth");
    }
  }, [user, loading, router]);

  useEffect(() => {
    apiFetch<{ zones: ApiZone[] }>("/api/v1/zones")
      .then((d) => {
        setZones(d.zones);
        if (d.zones[0]) setZoneId(d.zones[0].id);
      })
      .catch(() => {});
  }, []);

  const handleImageSelect = async (file: File | null) => {
    setImageFile(file);
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    setPreviewUrl(URL.createObjectURL(file));

    // Trigger AI Auto-Fill Preview
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("description", description);
      fd.append("image", file);
      const res = await apiFetch<{
        attributes: {
          category: string;
          color: string | null;
          brand: string | null;
          keywords: string[];
        };
      }>("/api/v1/items/analyze-preview", {
        method: "POST",
        body: fd,
      });

      if (res.attributes.category) setCategory(res.attributes.category);
      if (res.attributes.color && !color) setColor(res.attributes.color);
      if (res.attributes.brand && !brand) setBrand(res.attributes.brand);
      setAiTags(res.attributes.keywords ?? []);
    } catch {
      // Non-fatal preview error
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("title", title);
      fd.append("description", description);
      fd.append("category", category);
      if (color) fd.append("color", color);
      if (brand) fd.append("brand", brand);
      fd.append("zoneId", zoneId);
      fd.append("occurredAt", new Date(occurredAt).toISOString());
      if (imageFile) fd.append("image", imageFile);

      await apiFetch("/api/v1/items", {
        method: "POST",
        body: fd,
      });

      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-3xl p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Smart AI Item Report
            </h1>
            <p className="text-xs text-slate-400">
              Submitting immediately runs our autonomous matching agent.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-6">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-3">
            {(["lost", "found"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-2xl border p-4 text-left transition ${
                  type === t
                    ? t === "lost"
                      ? "border-rose-400/60 bg-rose-500/15 text-white"
                      : "border-emerald-400/60 bg-emerald-500/15 text-white"
                    : "border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700"
                }`}
              >
                <p className="font-display text-sm font-bold uppercase">
                  I {t} an Item
                </p>
                <p className="mt-1 text-xs opacity-80">
                  {t === "lost"
                    ? "Findora AI will search found reports & notify you."
                    : "Raw photo stays masked until true owner verifies."}
                </p>
              </button>
            ))}
          </div>

          {/* Image Upload with Scanning Beam */}
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Item Photo (Optional — enables AI auto-fill)
            </label>
            <label className="relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-6 transition hover:border-cyan-400/60">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) =>
                  handleImageSelect(e.target.files?.[0] ?? null)
                }
              />

              {previewUrl ? (
                <div className="relative flex flex-col items-center">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="max-h-48 rounded-xl object-contain"
                  />
                  {analyzing && (
                    <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_20px_#06b6d4]" />
                  )}
                </div>
              ) : (
                <>
                  <UploadCloud className="h-8 w-8 text-cyan-400" />
                  <p className="mt-2 text-xs font-medium text-slate-300">
                    Click to upload JPEG, PNG, or WebP (max 5MB)
                  </p>
                </>
              )}
            </label>
            {aiTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {aiTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Item Title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Silver MacBook Pro 14"
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Detailed Description (stickers, scratches, contents)
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include unique details to help the AI verify ownership..."
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="electronics">Electronics</option>
                <option value="wallet">Wallet</option>
                <option value="id_card">ID Card</option>
                <option value="bag">Bag / Backpack</option>
                <option value="keys">Keys</option>
                <option value="books">Books</option>
                <option value="accessories">Accessories</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Brand (Optional)
              </label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Apple, Sony, HydroFlask"
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Primary Color (Optional)
              </label>
              <input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g., Silver, Matte Black"
                className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Campus Zone Selector */}
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Campus Zone
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {zones.map((z) => {
                const selected = z.id === zoneId;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoneId(z.id)}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                      selected
                        ? "border-cyan-400/60 bg-cyan-500/15 text-white"
                        : "border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                    <div>
                      <p className="text-xs font-semibold">{z.name}</p>
                      <p className="text-[11px] opacity-75">{z.deskLocation}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </p>
          )}

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            disabled={submitting}
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Submit &amp; Run AI Matching
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
