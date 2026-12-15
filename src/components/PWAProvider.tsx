// src/components/PWAProvider.tsx
"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  RefreshCw,
  Download,
  X,
  Wifi,
  WifiOff,
  CheckCircle,
  Bell,
  BellRing,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

// ── VAPID Key Conversion Helper ───────────────────────────────────────────────
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// ── Context ───────────────────────────────────────────────────────────────────
interface PWAContextValue {
  isInstalled: boolean;
  isOnline: boolean;
  canInstall: boolean;
  pushPermission: NotificationPermission | "unsupported";
  isPushSubscribed: boolean;
  promptInstall: () => void;
  requestPushPermission: () => Promise<boolean>;
  sendTestAlert: (customTitle?: string, customBody?: string) => Promise<void>;
  clearBadge: () => void;
  reload: () => void;
}

const PWAContext = createContext<PWAContextValue>({
  isInstalled: false,
  isOnline: true,
  canInstall: false,
  pushPermission: "unsupported",
  isPushSubscribed: false,
  promptInstall: () => {},
  requestPushPermission: async () => false,
  sendTestAlert: async () => {},
  clearBadge: () => {},
  reload: () => {},
});

export const usePWA = () => useContext(PWAContext);

// ── Types ─────────────────────────────────────────────────────────────────────
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

// ── Reload Button ─────────────────────────────────────────────────────────────
function PWAReloadButton({ onClick }: { onClick: () => void }) {
  const [spinning, setSpinning] = useState(false);

  const handleClick = () => {
    setSpinning(true);
    setTimeout(() => onClick(), 300);
  };

  return (
    <button
      onClick={handleClick}
      aria-label="Reload app"
      className={cn(
        "fixed bottom-[5.5rem] right-4 z-40",
        "lg:bottom-6 lg:right-6",
        "w-12 h-12 rounded-full",
        "bg-[#0A2472] text-white",
        "shadow-lg shadow-[#0A2472]/30",
        "flex items-center justify-center",
        "transition-all duration-200",
        "hover:bg-[#1e3a8a] hover:scale-110 hover:shadow-xl",
        "active:scale-95",
        "border-2 border-white/20",
      )}
    >
      <RefreshCw className={cn("h-5 w-5", spinning && "animate-spin")} />
    </button>
  );
}

// ── Update Toast ──────────────────────────────────────────────────────────────
function UpdateToast({
  onUpdate,
  onDismiss,
}: {
  onUpdate: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className={cn(
        "fixed top-4 left-1/2 -translate-x-1/2 z-[9999]",
        "w-[calc(100vw-2rem)] max-w-sm",
        "bg-[#0A2472] text-white",
        "rounded-2xl shadow-2xl shadow-[#0A2472]/40",
        "border border-white/20",
        "p-4",
        "flex items-center gap-3",
        "animate-in slide-in-from-top-4 duration-300",
      )}
    >
      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
        <RefreshCw className="h-4 w-4 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">Update Available</p>
        <p className="text-xs text-white/70 mt-0.5">
          A new version of the portal is ready
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={onUpdate}
          className="px-3 py-1.5 bg-white text-[#0A2472] rounded-lg text-xs font-semibold hover:bg-white/90 transition-colors"
        >
          Update
        </button>
        <button
          onClick={onDismiss}
          className="p-1 text-white/60 hover:text-white transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ── Offline Banner ────────────────────────────────────────────────────────────
function OfflineBanner() {
  return (
    <div
      className={cn(
        "fixed top-0 left-0 right-0 z-[9998]",
        "bg-red-600 text-white",
        "px-4 py-2",
        "flex items-center justify-center gap-2",
        "text-sm font-medium",
        "animate-in slide-in-from-top-2 duration-300",
      )}
    >
      <WifiOff className="h-4 w-4 flex-shrink-0" />
      <span>You&apos;re offline — some features may not be available</span>
    </div>
  );
}

// ── Online Toast ──────────────────────────────────────────────────────────────
function OnlineToast({ onDismiss }: { onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 3000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <div
      className={cn(
        "fixed top-4 left-1/2 -translate-x-1/2 z-[9998]",
        "bg-emerald-600 text-white",
        "rounded-full shadow-lg",
        "px-4 py-2",
        "flex items-center gap-2",
        "text-sm font-medium",
        "animate-in slide-in-from-top-2 duration-300",
      )}
    >
      <Wifi className="h-4 w-4" />
      <span>Back online</span>
      <CheckCircle className="h-4 w-4" />
    </div>
  );
}

// ── Install Banner ────────────────────────────────────────────────────────────
function InstallBanner({
  onInstall,
  onDismiss,
}: {
  onInstall: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className={cn(
        "fixed bottom-[5.5rem] left-3 right-3 z-50",
        "lg:bottom-6 lg:left-auto lg:right-6 lg:w-96",
        "bg-[#0A2472] text-white",
        "rounded-2xl shadow-2xl shadow-[#0A2472]/40",
        "border border-white/20",
        "p-4",
        "animate-in slide-in-from-bottom-4 duration-300",
      )}
    >
      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 p-1 text-white/50 hover:text-white transition-colors"
        aria-label="Dismiss install prompt"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center flex-shrink-0 text-xl">
          🎓
        </div>
        <div className="flex-1 min-w-0 pr-4">
          <p className="font-bold text-sm">Install Vincollins Portal</p>
          <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
            Add to your home screen or desktop taskbar for fast access and
            offline support
          </p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={onInstall}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5",
                "bg-white text-[#0A2472]",
                "rounded-xl py-2 px-3",
                "text-xs font-semibold",
                "hover:bg-white/90 active:scale-95 transition-all",
              )}
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
            <button
              onClick={onDismiss}
              className="px-3 py-2 text-xs text-white/60 hover:text-white transition-colors rounded-xl hover:bg-white/10"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Push Notification Banner ──────────────────────────────────────────────────
function PushNotificationBanner({
  onEnable,
  onDismiss,
  loading,
  success,
}: {
  onEnable: () => void;
  onDismiss: () => void;
  loading: boolean;
  success: boolean;
}) {
  return (
    <div
      className={cn(
        "fixed bottom-[5.5rem] left-3 right-3 z-50",
        "lg:bottom-6 lg:left-auto lg:right-6 lg:w-96",
        "bg-[#0A2472] text-white",
        "rounded-2xl shadow-2xl shadow-[#0A2472]/50",
        "border border-white/20",
        "p-4",
        "animate-in slide-in-from-bottom-4 duration-300",
      )}
    >
      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 p-1 text-white/50 hover:text-white transition-colors"
        aria-label="Dismiss notification prompt"
      >
        <X className="h-4 w-4" />
      </button>

      {success ? (
        <div className="flex items-center gap-3 py-2 text-emerald-300 animate-in fade-in duration-200">
          <CheckCircle2 className="h-6 w-6 flex-shrink-0" />
          <div>
            <p className="font-bold text-sm">Instant Alerts Activated!</p>
            <p className="text-xs text-white/80 mt-0.5">
              Notifications enabled on this device.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center flex-shrink-0">
            <BellRing className="h-5 w-5 text-amber-300 animate-bounce" />
          </div>
          <div className="flex-1 min-w-0 pr-3">
            <p className="font-bold text-sm">Enable Instant Alerts</p>
            <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
              Get pop notifications on your desktop or phone when homework,
              exams, or report cards are posted.
            </p>
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={onEnable}
                disabled={loading}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5",
                  "bg-white text-[#0A2472]",
                  "rounded-xl py-2 px-3",
                  "text-xs font-bold shadow-md",
                  "hover:bg-white/90 active:scale-95 transition-all",
                  loading && "opacity-70 cursor-not-allowed",
                )}
              >
                <Bell className="h-3.5 w-3.5" />
                {loading ? "Activating..." : "Turn On Notifications"}
              </button>
              <button
                onClick={onDismiss}
                className="px-3 py-2 text-xs text-white/60 hover:text-white transition-colors rounded-xl hover:bg-white/10"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Provider ─────────────────────────────────────────────────────────────
export function PWAProvider({ children }: { children: React.ReactNode }) {
  const [isInstalled, setIsInstalled] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [showOffline, setShowOffline] = useState(false);
  const [showOnlineToast, setShowOnlineToast] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [swRegistration, setSwRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  // Push Notification States
  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [isPushSubscribed, setIsPushSubscribed] = useState(false);
  const [showPushBanner, setShowPushBanner] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushSuccess, setPushSuccess] = useState(false);

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const installDismissedRef = useRef(false);

  // ── Sync Subscription with Backend ───────────────────────────────────────
  const syncPushSubscription = useCallback(async (sub: PushSubscription) => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: sub,
          userId: user?.id || null,
        }),
      });
      setIsPushSubscribed(true);
    } catch (err) {
      console.warn("[PWA] Push subscription sync failed:", err);
    }
  }, []);

  // ── Clear App Icon Badge ──────────────────────────────────────────────────
  const clearBadge = useCallback(() => {
    if (typeof navigator !== "undefined" && "clearAppBadge" in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  }, []);

  // ── Detect standalone + initial online state ──────────────────────────────
  useEffect(() => {
    setIsInstalled(detectStandalone());
    setIsOnline(navigator.onLine);
    if (!navigator.onLine) setShowOffline(true);
  }, []);

  // ── Check Push Permission & Auto-Prompt ───────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPushPermission("unsupported");
      return;
    }

    setPushPermission(Notification.permission);

    if (Notification.permission === "granted" && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(async (reg) => {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          setIsPushSubscribed(true);
          syncPushSubscription(sub);
        }
      });
    } else if (Notification.permission === "default") {
      const dismissed = localStorage.getItem("vincollins-push-dismissed");
      const lastDismissed = dismissed ? parseInt(dismissed, 10) : 0;
      const threeDays = 3 * 24 * 60 * 60 * 1000;

      if (Date.now() - lastDismissed > threeDays) {
        const timer = setTimeout(() => {
          setShowPushBanner(true);
        }, 4000);
        return () => clearTimeout(timer);
      }
    }
  }, [syncPushSubscription]);

  // ── Register Service Worker (Active in Dev & Prod) ──────────────────────────
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator))
      return;

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });

        setSwRegistration(reg);
        console.log("[PWA] Service worker registered successfully");

        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setShowUpdate(true);
            }
          });
        });

        setInterval(() => reg.update(), 60 * 60 * 1000);
      } catch (err) {
        console.warn("[PWA] Service worker registration failed:", err);
      }
    };

    register();
  }, []);

  // ── Online / Offline ──────────────────────────────────────────────────────
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowOffline(false);
      setShowOnlineToast(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowOffline(true);
      setShowOnlineToast(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // ── Install Prompt ────────────────────────────────────────────────────────
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;

      const dismissed = localStorage.getItem("pwa-install-dismissed");
      const lastDismissed = dismissed ? parseInt(dismissed, 10) : 0;
      const oneWeek = 7 * 24 * 60 * 60 * 1000;

      if (
        !installDismissedRef.current &&
        Date.now() - lastDismissed > oneWeek
      ) {
        setTimeout(() => {
          if (deferredPromptRef.current) setShowInstallBanner(true);
        }, 12_000);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
    };
  }, []);

  // ── Instant Direct Test Alert (Desktop & Mobile Compatible) ───────────────
  const sendTestAlert = useCallback(
    async (customTitle?: string, customBody?: string) => {
      const title = customTitle || "🎓 Vincollins College Alert";
      const body =
        customBody ||
        "Quadratic Equations Practice 2 has been posted. Due Friday.";

      const options: NotificationOptions = {
        body,
        icon: "/favicon.png",
        badge: "/favicon.png",
        tag: "vincollins-alert",
        requireInteraction: true, // Key: Keeps banner on screen on Windows & Mac
        data: { url: "/student/assignments" },
      };

      console.log(
        "[PWA] Triggering notification. Current permission:",
        Notification.permission,
      );

      // Method 1: Trigger via Service Worker Registration directly
      if ("serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification(title, options);
          console.log("[PWA] Alert displayed via ServiceWorkerRegistration");
          if ("setAppBadge" in navigator) {
            navigator.setAppBadge(1).catch(() => {});
          }
          return;
        } catch (err) {
          console.warn(
            "[PWA] SW showNotification failed, using fallback:",
            err,
          );
        }
      }

      // Method 2: Direct Window Notification (Instant Desktop Fallback)
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, options);
        console.log("[PWA] Alert displayed via direct Window Notification");
        if ("setAppBadge" in navigator) {
          navigator.setAppBadge(1).catch(() => {});
        }
      }
    },
    [],
  );

  // ── Request Push Permission Action ────────────────────────────────────────
  const requestPushPermission = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return false;
    }

    setPushLoading(true);
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);

      if (permission !== "granted") {
        setShowPushBanner(false);
        return false;
      }

      // Fire confirmation alert immediately
      await sendTestAlert(
        "🎓 Vincollins College",
        "Notifications are active! You will get pop alerts for assignments, exams, and report cards.",
      );

      // Subscribe to VAPID Web Push if available
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (vapidKey && "serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidKey),
            });
          }
          await syncPushSubscription(sub);
        } catch (subErr) {
          console.warn("[PWA] VAPID subscription warning:", subErr);
        }
      }

      setPushSuccess(true);
      setTimeout(() => setShowPushBanner(false), 2000);
      return true;
    } catch (err) {
      console.error("[PWA] Error activating push notifications:", err);
      setShowPushBanner(false);
      return false;
    } finally {
      setPushLoading(false);
    }
  }, [sendTestAlert, syncPushSubscription]);

  const dismissPushBanner = useCallback(() => {
    setShowPushBanner(false);
    localStorage.setItem("vincollins-push-dismissed", Date.now().toString());
  }, []);

  // ── PWA Install Action ────────────────────────────────────────────────────
  const promptInstall = useCallback(async () => {
    if (!deferredPromptRef.current) return;
    await deferredPromptRef.current.prompt();
    const { outcome } = await deferredPromptRef.current.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
      setShowInstallBanner(false);
    }
    deferredPromptRef.current = null;
  }, []);

  const dismissInstall = useCallback(() => {
    setShowInstallBanner(false);
    installDismissedRef.current = true;
    localStorage.setItem("pwa-install-dismissed", Date.now().toString());
  }, []);

  const handleUpdate = useCallback(() => {
    setShowUpdate(false);
    if (swRegistration?.waiting) {
      swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
    }
    window.location.reload();
  }, [swRegistration]);

  const reload = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <PWAContext.Provider
      value={{
        isInstalled,
        isOnline,
        canInstall: !!deferredPromptRef.current,
        pushPermission,
        isPushSubscribed,
        promptInstall,
        requestPushPermission,
        sendTestAlert,
        clearBadge,
        reload,
      }}
    >
      {showOffline && <OfflineBanner />}
      {showOnlineToast && (
        <OnlineToast onDismiss={() => setShowOnlineToast(false)} />
      )}
      {showUpdate && (
        <UpdateToast
          onUpdate={handleUpdate}
          onDismiss={() => setShowUpdate(false)}
        />
      )}

      {/* Push Notification Activation Banner */}
      {showPushBanner && (
        <PushNotificationBanner
          onEnable={requestPushPermission}
          onDismiss={dismissPushBanner}
          loading={pushLoading}
          success={pushSuccess}
        />
      )}

      {/* Install Banner */}
      {showInstallBanner && !showPushBanner && (
        <InstallBanner onInstall={promptInstall} onDismiss={dismissInstall} />
      )}

      {isInstalled && <PWAReloadButton onClick={reload} />}

      {children}
    </PWAContext.Provider>
  );
}
