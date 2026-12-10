"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, ApiNotification } from "@/lib/api-client";
import { useAuth } from "./AuthProvider";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    const fetchNotifs = () => {
      apiFetch<{ notifications: ApiNotification[]; unreadCount: number }>(
        "/api/v1/notifications"
      )
        .then((d) => {
          setNotifications(d.notifications);
          setUnreadCount(d.unreadCount);
        })
        .catch(() => {});
    };
    fetchNotifs();
    const timer = setInterval(fetchNotifs, 15000);
    return () => clearInterval(timer);
  }, [user, pathname]);

  const markRead = async (id: string, matchId: string | null) => {
    await apiFetch(`/api/v1/notifications/${id}/read`, {
      method: "PATCH",
    }).catch(() => {});
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    setNotifOpen(false);
    if (matchId) {
      router.push(`/matches/${matchId}`);
    }
  };

  const navLinks = [
    { href: "/", label: "Overview", icon: Compass },
    ...(user
      ? [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { href: "/report", label: "Report Item", icon: PlusCircle },
        ]
      : []),
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: "Admin Desk", icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between rounded-2xl border border-slate-700/40 bg-slate-950/75 px-4 py-2.5 backdrop-blur-xl shadow-2xl">
        <Link href="/" className="flex items-center gap-2.5">
          <motion.div
            whileHover={{ rotate: 12, scale: 1.06 }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-cyan-500 to-emerald-400 shadow-lg shadow-indigo-500/25"
          >
            <Sparkles className="h-5 w-5 text-white" />
          </motion.div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Findora<span className="text-cyan-400">.AI</span>
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-indigo-500/20 border border-indigo-400/30"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 text-cyan-400" />
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <div className="relative">
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </motion.button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-700/60 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-xl"
                    >
                      <div className="mb-2 flex items-center justify-between px-1">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          AI Notifications
                        </span>
                        <span className="text-xs text-cyan-400">
                          {unreadCount} unread
                        </span>
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-6 text-center text-xs text-slate-500">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              onClick={() => markRead(n.id, n.relatedMatchId)}
                              className={`w-full rounded-xl border p-2.5 text-left transition ${
                                n.isRead
                                  ? "border-slate-800/70 bg-slate-900/40 text-slate-400"
                                  : "border-indigo-500/30 bg-indigo-500/10 text-slate-100"
                              }`}
                            >
                              <p className="text-xs font-semibold">{n.title}</p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                                {n.message}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="hidden items-center gap-2 rounded-xl border border-slate-700/50 bg-slate-900/60 px-3 py-1.5 sm:flex">
                <span className="text-xs font-medium text-slate-200">
                  {user.fullName}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    user.role === "admin"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-indigo-500/20 text-indigo-300"
                  }`}
                >
                  {user.role}
                </span>
              </div>

              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-700/60 bg-slate-900/70 px-3 text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </motion.button>
            </>
          ) : (
            <Link href="/auth">
              <motion.span
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25"
              >
                Launch App
              </motion.span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
