"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  Home,
} from "lucide-react";

interface PartingUser {
  name?: string;
  role?: string;
  class?: string;
  timestamp?: string;
}

interface RoleTheme {
  label: string;
  glowColor: string;
  textAccent: string;
  borderGradient: string;
  iconBg: string;
  iconBorder: string;
  badge: string;
  chip: string;
  button: string;
  buttonIconBox: string;
  buttonSubtext: string;
  progressBar: string;
  pulseDot: string;
}

const THEMES: Record<string, RoleTheme> = {
  student: {
    label: "Student",
    glowColor: "rgba(16,185,129,0.13)",
    textAccent: "text-emerald-400",
    borderGradient: "from-emerald-500 via-teal-400 to-emerald-600",
    iconBg: "bg-emerald-500/10",
    iconBorder: "border-emerald-500/30",
    badge: "bg-emerald-950/70 border-emerald-800/80 text-emerald-400",
    chip: "bg-emerald-950/60 border-emerald-800/40 text-emerald-400",
    button: "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-950/50 focus:ring-emerald-400/40",
    buttonIconBox: "bg-emerald-700/60 group-hover:bg-emerald-600",
    buttonSubtext: "text-emerald-100/80",
    progressBar: "bg-emerald-500",
    pulseDot: "bg-emerald-400",
  },
  teacher: {
    label: "Academic Staff",
    glowColor: "rgba(59,130,246,0.13)",
    textAccent: "text-blue-400",
    borderGradient: "from-blue-500 via-cyan-400 to-indigo-600",
    iconBg: "bg-blue-500/10",
    iconBorder: "border-blue-500/30",
    badge: "bg-blue-950/70 border-blue-800/80 text-blue-400",
    chip: "bg-blue-950/60 border-blue-800/40 text-blue-400",
    button: "bg-blue-600 hover:bg-blue-500 shadow-blue-950/50 focus:ring-blue-400/40",
    buttonIconBox: "bg-blue-700/60 group-hover:bg-blue-600",
    buttonSubtext: "text-blue-100/80",
    progressBar: "bg-blue-500",
    pulseDot: "bg-blue-400",
  },
  admin: {
    label: "System Administrator",
    glowColor: "rgba(139,92,246,0.13)",
    textAccent: "text-violet-400",
    borderGradient: "from-violet-500 via-purple-400 to-indigo-600",
    iconBg: "bg-violet-500/10",
    iconBorder: "border-violet-500/30",
    badge: "bg-violet-950/70 border-violet-800/80 text-violet-400",
    chip: "bg-violet-950/60 border-violet-800/40 text-violet-400",
    button: "bg-violet-600 hover:bg-violet-500 shadow-violet-950/50 focus:ring-violet-400/40",
    buttonIconBox: "bg-violet-700/60 group-hover:bg-violet-600",
    buttonSubtext: "text-violet-100/80",
    progressBar: "bg-violet-500",
    pulseDot: "bg-violet-400",
  },
  parent: {
    label: "Parent / Guardian",
    glowColor: "rgba(245,158,11,0.13)",
    textAccent: "text-amber-400",
    borderGradient: "from-amber-500 via-yellow-400 to-orange-600",
    iconBg: "bg-amber-500/10",
    iconBorder: "border-amber-500/30",
    badge: "bg-amber-950/70 border-amber-800/80 text-amber-400",
    chip: "bg-amber-950/60 border-amber-800/40 text-amber-400",
    button: "bg-amber-600 hover:bg-amber-500 shadow-amber-950/50 focus:ring-amber-400/40",
    buttonIconBox: "bg-amber-700/60 group-hover:bg-amber-600",
    buttonSubtext: "text-amber-100/80",
    progressBar: "bg-amber-500",
    pulseDot: "bg-amber-400",
  },
};

function resolveTheme(role?: string): RoleTheme {
  if (!role) return THEMES.student;
  const r = role.toLowerCase();
  if (r.includes("admin")) return THEMES.admin;
  if (r.includes("teacher") || r.includes("staff")) return THEMES.teacher;
  if (r.includes("parent") || r.includes("guardian")) return THEMES.parent;
  return THEMES.student;
}

export default function SignedOutPage() {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [user, setUser] = useState<PartingUser | null>(null);
  const [mounted, setMounted] = useState(false);
  const [countdown, setCountdown] = useState(8);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem("vincollins_parting_user");
      if (raw) {
        setUser(JSON.parse(raw));
      }
    } catch {
      setUser(null);
    }
  }, []);

  // Auto-redirect timer
  useEffect(() => {
    if (!mounted || isPaused) return;

    if (countdown <= 0) {
      startTransition(() => {
        router.push("/portal");
      });
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown, isPaused, mounted, router]);

  const handleManualRedirect = (path: string) => {
    try {
      localStorage.removeItem("vincollins_parting_user");
    } catch {
      // ignore
    }
    startTransition(() => {
      router.push(path);
    });
  };

  const theme = resolveTheme(user?.role);

  if (!mounted) {
    return (
      <div className="h-dvh bg-slate-950 flex items-center justify-center p-4">
        <div className="w-8 h-8 border-2 border-slate-700 border-t-emerald-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative h-dvh max-h-dvh w-full bg-slate-950 flex flex-col justify-between items-center px-4 py-2 sm:py-3.5 overflow-hidden font-sans selection:bg-slate-700 selection:text-white pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {/* Dynamic role ambient glow */}
      <div
        className="absolute inset-0 pointer-events-none transition-colors duration-500"
        style={{
          background: `radial-gradient(ellipse 80% 50% at 50% -10%, ${theme.glowColor}, rgba(255,255,255,0))`,
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b0a_1px,transparent_1px),linear-gradient(to_bottom,#1e293b0a_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      {/* Top Institutional Header */}
      <header className="relative z-10 w-full max-w-sm sm:max-w-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/80 text-white flex items-center justify-center font-bold text-xs shadow-sm tracking-tight shrink-0">
            V
          </div>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-[13px] font-semibold tracking-tight text-white leading-none truncate">
              Vincollins Schools
            </h1>
            <p className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5 leading-none truncate">
              Academic Management System
            </p>
          </div>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium backdrop-blur-sm shrink-0 transition-colors ${theme.badge}`}
        >
          <ShieldCheck className="w-3 h-3 shrink-0" />
          <span>Secure Session</span>
        </div>
      </header>

      {/* Main Success Modal */}
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-sm sm:max-w-md my-auto"
        >
          <div className="relative rounded-2xl bg-slate-900/95 border border-slate-800/90 shadow-2xl shadow-black/80 backdrop-blur-xl p-3.5 sm:p-5 overflow-hidden">
            {/* Top decorative role gradient bar */}
            <div
              className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${theme.borderGradient}`}
            />

            {/* Success Icon & Primary Header */}
            <div className="text-center pt-0.5 pb-2.5">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 280,
                  damping: 22,
                  delay: 0.05,
                }}
                className={`relative inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border mb-1.5 shadow-inner transition-colors ${theme.iconBg} ${theme.iconBorder} ${theme.textAccent}`}
              >
                <motion.svg
                  className="w-5 h-5 sm:w-6 sm:h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M20 6L9 17l-5-5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.35, delay: 0.15, ease: "easeOut" }}
                  />
                </motion.svg>
              </motion.div>

              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
                Successfully Signed Out
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 max-w-xs mx-auto leading-normal font-normal">
                Your session has been securely closed. See you soon!
              </p>
            </div>

            {/* User Snapshot Badge */}
            {user?.name && (
              <div className="mb-2.5 p-2 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-slate-800 text-slate-300 font-semibold text-[11px] flex items-center justify-center uppercase shrink-0">
                    {user.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate leading-none">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-none">
                      {theme.label}
                      {user.class ? ` • ${user.class}` : ""}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[9px] font-medium border px-1.5 py-0.5 rounded shrink-0 ${theme.chip}`}
                >
                  Logged Out
                </span>
              </div>
            )}

            {/* Session Security Confirmation Checklist */}
            <div className="mb-2.5 rounded-xl bg-slate-950/40 border border-slate-800/60 divide-y divide-slate-800/60 text-xs">
              <div className="py-1.5 px-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.textAccent}`} />
                  <div className="min-w-0 leading-tight">
                    <p className="font-medium text-slate-200 text-[11px] sm:text-xs truncate">
                      Account session closed
                    </p>
                    <p className="text-[9px] sm:text-[10px] text-slate-400 truncate">
                      Authentication access terminated
                    </p>
                  </div>
                </div>
                <span className={`text-[8px] sm:text-[9px] font-medium border px-1.5 py-0.2 rounded shrink-0 ${theme.chip}`}>
                  Complete
                </span>
              </div>

              <div className="py-1.5 px-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.textAccent}`} />
                  <div className="min-w-0 leading-tight">
                    <p className="font-medium text-slate-200 text-[11px] sm:text-xs truncate">
                      Session credentials cleared
                    </p>
                    <p className="text-[9px] sm:text-[10px] text-slate-400 truncate">
                      Local session data cleaned up
                    </p>
                  </div>
                </div>
                <span className={`text-[8px] sm:text-[9px] font-medium border px-1.5 py-0.2 rounded shrink-0 ${theme.chip}`}>
                  Complete
                </span>
              </div>

              <div className="py-1.5 px-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.textAccent}`} />
                  <div className="min-w-0 leading-tight">
                    <p className="font-medium text-slate-200 text-[11px] sm:text-xs truncate">
                      Portal access protected
                    </p>
                    <p className="text-[9px] sm:text-[10px] text-slate-400 truncate">
                      Sign-in required to continue
                    </p>
                  </div>
                </div>
                <span className={`text-[8px] sm:text-[9px] font-medium border px-1.5 py-0.2 rounded shrink-0 ${theme.chip}`}>
                  Complete
                </span>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              onClick={() => handleManualRedirect("/portal")}
              className={`group w-full min-h-[42px] flex items-center justify-between py-2 px-3 rounded-xl active:scale-[0.98] text-white font-medium text-xs sm:text-[13px] transition-all duration-150 shadow-md focus:outline-none focus:ring-2 ${theme.button}`}
            >
              <div className="text-left">
                <p className="font-semibold leading-tight">Return to Sign In</p>
                <p className={`text-[9px] sm:text-[10px] font-normal mt-0.5 ${theme.buttonSubtext}`}>
                  Continue to the Vincollins portal
                </p>
              </div>
              <div
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-colors shrink-0 ${theme.buttonIconBox}`}
              >
                <ArrowRight className="w-3.5 h-3.5 text-white group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>

            {/* Secondary Action Link */}
            <div className="mt-1.5 flex items-center justify-center">
              <button
                onClick={() => handleManualRedirect("/")}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 active:scale-[0.98] transition-all py-0.5 px-2 rounded-md"
              >
                <Home className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Visit School Website</span>
              </button>
            </div>

            {/* Countdown Bar & Controller */}
            <div className="mt-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span className="flex items-center gap-1.5 truncate pr-2">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${theme.pulseDot}`}
                  />
                  <span className="truncate">
                    {isPaused
                      ? "Redirect paused"
                      : `Redirecting in ${countdown}s`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-300 hover:text-white active:scale-[0.98] px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 transition-colors shrink-0"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-2 h-2 fill-current" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-2 h-2 fill-current" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${theme.progressBar}`}
                  initial={{ width: "100%" }}
                  animate={{ width: isPaused ? `${(countdown / 8) * 100}%` : "0%" }}
                  transition={{ duration: isPaused ? 0 : countdown, ease: "linear" }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Institutional Footer */}
      <footer className="relative z-10 w-full max-w-sm sm:max-w-md text-center py-0.5 shrink-0">
        <p className="text-[10px] text-slate-500">
          Vincollins College &bull; Secure Academic Environment
        </p>
      </footer>
    </div>
  );
}