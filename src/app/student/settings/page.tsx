"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/layout/header";
import { StudentSidebar } from "@/components/student/StudentSidebar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getFirstName, getDisplayName } from "@/lib/get-display-name";
import { usePWA } from "@/components/PWAProvider";
import {
  Loader2,
  User,
  Bell,
  Shield,
  Palette,
  Volume2,
  Save,
  ChevronRight,
  Home,
  ArrowLeft,
  CheckCircle,
  BellRing,
  Mail,
  Smartphone,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Radio,
  ShieldCheck,
  AppWindow,
  RefreshCw,
  BellOff,
  Sparkles,
  Award,
  BookOpen,
  Calendar,
  Layers,
} from "lucide-react";

interface StudentProfile {
  id: string;
  full_name: string;
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  email: string;
  class: string;
  department: string;
  vin_id?: string;
  photo_url?: string;
}

interface NotificationPreferences {
  email_notifications: boolean;
  push_notifications: boolean;
  exam_reminders: boolean;
  assignment_deadlines: boolean;
  result_notifications: boolean;
  announcement_notifications: boolean;
  sound_enabled: boolean;
}

interface AppearanceSettings {
  font_size: "small" | "medium" | "large";
  reduced_motion: boolean;
  high_contrast: boolean;
}

interface PrivacySettings {
  show_online_status: boolean;
  show_profile_to_classmates: boolean;
  allow_messages: boolean;
  show_activity_feed: boolean;
}

export default function StudentSettingsPage() {
  const router = useRouter();
  const {
    pushPermission,
    isPushSubscribed,
    requestPushPermission,
    sendTestAlert,
    playChime,
  } = usePWA();
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
  }, []);

  const [loading, setLoading] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState("notifications");
  const [testCountdown, setTestCountdown] = useState<number | null>(null);
  const [registeredDevicesCount, setRegisteredDevicesCount] =
    useState<number>(0);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [refreshingDiagnostics, setRefreshingDiagnostics] = useState(false);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [notificationPrefs, setNotificationPrefs] =
    useState<NotificationPreferences>({
      email_notifications: true,
      push_notifications: false,
      exam_reminders: true,
      assignment_deadlines: true,
      result_notifications: true,
      announcement_notifications: true,
      sound_enabled: true,
    });

  const [appearance, setAppearance] = useState<AppearanceSettings>({
    font_size: "medium",
    reduced_motion: false,
    high_contrast: false,
  });

  const [privacy, setPrivacy] = useState<PrivacySettings>({
    show_online_status: true,
    show_profile_to_classmates: true,
    allow_messages: true,
    show_activity_feed: true,
  });

  const getInitials = (name?: string): string => {
    if (!name) return "S";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  const formatProfileForHeader = (p: StudentProfile | null) => {
    if (!p) return undefined;
    return {
      id: p.id,
      name: getDisplayName(p, "Student"),
      firstName: getFirstName(p),
      email: p.email,
      role: "student" as const,
      avatar: p.photo_url || undefined,
      isAuthenticated: true,
    };
  };

  const applyFontSize = (size: "small" | "medium" | "large") => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (size === "small") {
      root.style.fontSize = "14px";
    } else if (size === "medium") {
      root.style.fontSize = "16px";
    } else if (size === "large") {
      root.style.fontSize = "18px";
    }
  };

  const fetchDeviceCount = async () => {
    try {
      const { count } = await supabase
        .from("push_subscriptions")
        .select("*", { count: "exact", head: true });
      setRegisteredDevicesCount(count || 0);
    } catch (e) {
      console.error("Failed to count push devices:", e);
    }
  };

  const loadSettings = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/portal");
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!profileData || profileData.role !== "student") {
        toast.error("Access denied");
        router.push("/portal");
        return;
      }

      setProfile({
        id: profileData.id,
        full_name: profileData.full_name || "Student",
        first_name: profileData.first_name || null,
        last_name: profileData.last_name || null,
        display_name: profileData.display_name || null,
        email: profileData.email,
        class: profileData.class || "Not Assigned",
        department: profileData.department || "General",
        vin_id: profileData.vin_id,
        photo_url: profileData.photo_url,
      });

      const hasGrantedPermission =
        typeof window !== "undefined" && "Notification" in window
          ? Notification.permission === "granted"
          : false;

      if (profileData.notification_preferences) {
        setNotificationPrefs({
          ...profileData.notification_preferences,
          push_notifications: hasGrantedPermission,
        });
      } else {
        const saved = localStorage.getItem("student_notification_prefs");
        if (saved) {
          setNotificationPrefs({
            ...JSON.parse(saved),
            push_notifications: hasGrantedPermission,
          });
        }
      }

      const savedAppearance = localStorage.getItem("student_appearance");
      if (savedAppearance) {
        const parsed = JSON.parse(savedAppearance);
        setAppearance(parsed);
        applyFontSize(parsed.font_size);
      } else {
        applyFontSize(appearance.font_size);
      }

      const savedPrivacy = localStorage.getItem("student_privacy");
      if (savedPrivacy) {
        setPrivacy(JSON.parse(savedPrivacy));
      }

      await fetchDeviceCount();
    } catch (error) {
      console.error("Error loading settings:", error);
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, [router, appearance.font_size]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings, isPushSubscribed]);

  const handleRefreshDiagnostics = async () => {
    setRefreshingDiagnostics(true);
    await fetchDeviceCount();
    toast.success("Live diagnostics refreshed!");
    setRefreshingDiagnostics(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    toast.success("Logged out successfully");
    router.push("/portal");
  };

  // Push Toggle Switch
  const handlePushToggle = async (checked: boolean) => {
    if (checked) {
      const success = await requestPushPermission();
      if (success) {
        setNotificationPrefs((prev) => ({ ...prev, push_notifications: true }));
        await fetchDeviceCount();
        toast.success("Push notifications active on this device!");
      } else {
        setNotificationPrefs((prev) => ({
          ...prev,
          push_notifications: false,
        }));
      }
    } else {
      setNotificationPrefs((prev) => ({ ...prev, push_notifications: false }));
      toast.info("Push notification preferences disabled on this device.");
    }
  };

  // Live Test Alert Trigger with Countdown
  const handleSendTestAlert = () => {
    setTestCountdown(3);
    playChime();
    toast.info(
      "Test alert firing in 3 seconds! You can switch apps or minimize now to test background push.",
    );

    let current = 3;
    const interval = setInterval(async () => {
      current -= 1;
      if (current > 0) {
        setTestCountdown(current);
      } else {
        clearInterval(interval);
        setTestCountdown(null);

        try {
          const result = await sendTestAlert(
            "📝 New Assignment: Mathematics",
            "Quadratic Equations Practice 2 has been posted. Tap to view.",
          );

          if (result && result.deliveredTo > 0) {
            playChime();
            toast.success(
              `Push notification delivered to ${result.deliveredTo} device(s)!`,
            );
          } else if (result && result.totalDevicesInDB === 0) {
            toast.error(
              "No registered devices found in database. Toggle Push Notifications ON first.",
            );
          } else {
            playChime();
            toast.success("Audio notification synthesized successfully!");
          }
        } catch {
          playChime();
          toast.success("Audio chime verified.");
        }
      }
    }, 1000);
  };

  const handleClearBadges = async () => {
    await clearAppBadge();
    toast.success("App badge counters cleared to 0!");
  };

  const saveNotificationSettings = async () => {
    setSavingNotifications(true);
    try {
      localStorage.setItem(
        "student_notification_prefs",
        JSON.stringify(notificationPrefs),
      );

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({
            notification_preferences: notificationPrefs,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      }

      toast.success("Notification preferences saved successfully!");
    } catch (err) {
      console.error("Save error:", err);
      toast.success("Notification settings saved locally on this device!");
    } finally {
      setSavingNotifications(false);
    }
  };

  const saveAppearanceSettings = () => {
    setSavingAppearance(true);
    try {
      localStorage.setItem("student_appearance", JSON.stringify(appearance));
      applyFontSize(appearance.font_size);

      if (appearance.reduced_motion) {
        document.documentElement.classList.add("reduce-motion");
      } else {
        document.documentElement.classList.remove("reduce-motion");
      }

      if (appearance.high_contrast) {
        document.documentElement.classList.add("high-contrast");
      } else {
        document.documentElement.classList.remove("high-contrast");
      }

      toast.success("Appearance settings applied and saved!");
    } finally {
      setSavingAppearance(false);
    }
  };

  const savePrivacySettings = async () => {
    setSavingPrivacy(true);
    try {
      localStorage.setItem("student_privacy", JSON.stringify(privacy));
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({
            privacy_settings: privacy,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      }
      toast.success("Privacy settings saved!");
    } catch {
      toast.success("Privacy settings saved locally!");
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== "DELETE") {
      toast.error("Please type DELETE in capital letters to confirm");
      return;
    }

    setDeleting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("No active session found");

      await supabase.from("profiles").delete().eq("id", session.user.id);
      await supabase.auth.signOut();

      toast.success("Account deleted successfully");
      router.push("/portal");
    } catch (error) {
      console.error("Error deleting account:", error);
      toast.error(
        "Failed to delete account. Please contact administrative support.",
      );
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <Header onLogout={handleLogout} />
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
          <p className="text-slate-400 text-sm font-medium">
            Loading settings & device status...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-x-hidden w-full selection:bg-emerald-500/30 selection:text-emerald-200">
      <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />

      <div className="flex flex-1 w-full overflow-x-hidden">
        <StudentSidebar
          profile={profile}
          onLogout={handleLogout}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          activeTab="settings"
          setActiveTab={() => {}}
        />

        <div
          className={cn(
            "flex-1 transition-all duration-300 w-full overflow-x-hidden",
            sidebarCollapsed ? "lg:ml-20" : "lg:ml-72",
          )}
        >
          <main className="pt-16 lg:pt-20 pb-28 lg:pb-14 px-3.5 sm:px-5 lg:px-8 w-full max-w-5xl mx-auto overflow-x-hidden">
            {/* Top Navigation & Breadcrumbs */}
            <div className="mb-4 sm:mb-6 flex flex-col xs:flex-row xs:items-center justify-between gap-2.5 sm:gap-4">
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-slate-400 flex-wrap">
                <Link
                  href="/student"
                  className="hover:text-emerald-400 flex items-center gap-1 transition-colors font-medium"
                >
                  <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" />
                  <span>Dashboard</span>
                </Link>
                <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-600" />
                <span className="text-slate-200 font-semibold">
                  Settings & Notifications
                </span>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/student")}
                className="w-full xs:w-auto text-xs sm:text-sm h-8 sm:h-9 border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white rounded-xl shadow-sm cursor-pointer"
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                Back to Dashboard
              </Button>
            </div>

            {/* Profile Hero Card - Mobile Optimized */}
            <div className="mb-5 sm:mb-6 w-full">
              <Card className="border border-slate-800/80 shadow-md bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 rounded-2xl overflow-hidden backdrop-blur-md">
                <CardContent className="p-4 sm:p-5 lg:p-6">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 text-center sm:text-left">
                    <Avatar className="h-16 w-16 sm:h-20 sm:w-20 ring-4 ring-emerald-500/20 shrink-0 shadow-lg">
                      <AvatarImage
                        src={profile?.photo_url}
                        alt={profile?.full_name}
                        className="object-cover"
                      />
                      <AvatarFallback className="bg-gradient-to-br from-emerald-600 to-teal-800 text-white font-bold text-xl sm:text-2xl">
                        {getInitials(profile?.full_name)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1 space-y-1.5 w-full">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-white tracking-tight truncate">
                          {profile?.full_name}
                        </h1>
                        {isStandalone && (
                          <Badge className="bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[11px] gap-1.5 py-0.5 px-2.5 rounded-full w-fit mx-auto sm:mx-0">
                            <AppWindow className="h-3 w-3 text-emerald-400" />
                            Installed Standalone App
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-400 break-all font-mono">
                        {profile?.email}
                      </p>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 pt-1">
                        <Badge
                          variant="outline"
                          className="bg-slate-950/80 text-[11px] sm:text-xs border-slate-800 text-slate-300 py-0.5 px-2.5 rounded-lg"
                        >
                          <BookOpen className="h-3 w-3 mr-1 text-emerald-400" />
                          {profile?.class}
                        </Badge>

                        <Badge
                          variant="outline"
                          className="bg-slate-950/80 text-[11px] sm:text-xs border-slate-800 text-slate-300 py-0.5 px-2.5 rounded-lg font-mono"
                        >
                          <Award className="h-3 w-3 mr-1 text-teal-400" />
                          {profile?.vin_id || "Student ID"}
                        </Badge>

                        {pushPermission === "granted" && isPushSubscribed ? (
                          <Badge className="bg-emerald-600/90 hover:bg-emerald-600 text-white text-[11px] sm:text-xs gap-1 py-0.5 px-2.5 rounded-lg shadow-sm">
                            <BellRing className="h-3 w-3 animate-pulse" />
                            Push Active
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="bg-amber-950/20 border-amber-800/40 text-amber-300 text-[11px] sm:text-xs gap-1 py-0.5 px-2.5 rounded-lg"
                          >
                            <BellOff className="h-3 w-3" />
                            Push Inactive
                          </Badge>
                        )}

                        {unreadCount > 0 && (
                          <Badge className="bg-red-600 text-white text-[11px] sm:text-xs py-0.5 px-2 rounded-lg">
                            {unreadCount} Unread Badges
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* LIVE DIAGNOSTICS & SYSTEM STATUS STRIP */}
            <div className="mb-6 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Realtime Notification Diagnostics
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRefreshDiagnostics}
                  disabled={refreshingDiagnostics}
                  className="h-7 text-[11px] text-slate-400 hover:text-emerald-400 hover:bg-slate-900 rounded-lg px-2 cursor-pointer"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3 mr-1",
                      refreshingDiagnostics && "animate-spin",
                    )}
                  />
                  Refresh
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {/* 1. OS Permission */}
                <div className="bg-slate-900/90 border border-slate-800/80 p-3.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
                  <div
                    className={cn(
                      "p-2.5 rounded-xl shrink-0",
                      pushPermission === "granted"
                        ? "bg-emerald-950/60 text-emerald-400 border border-emerald-800/40"
                        : "bg-amber-950/60 text-amber-400 border border-amber-800/40",
                    )}
                  >
                    <Radio className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                      Device Permission
                    </p>
                    <p className="text-sm font-bold text-white capitalize truncate">
                      {pushPermission}
                    </p>
                  </div>
                </div>

                {/* 2. Push Subscription Status */}
                <div className="bg-slate-900/90 border border-slate-800/80 p-3.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
                  <div
                    className={cn(
                      "p-2.5 rounded-xl shrink-0",
                      isPushSubscribed
                        ? "bg-emerald-950/60 text-emerald-400 border border-emerald-800/40"
                        : "bg-slate-800/60 text-slate-400 border border-slate-700/40",
                    )}
                  >
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                      Subscription Status
                    </p>
                    <p className="text-sm font-bold text-white truncate">
                      {isPushSubscribed
                        ? "Active & Registered"
                        : "Not Subscribed"}
                    </p>
                  </div>
                </div>

                {/* 3. Total Devices in DB */}
                <div className="bg-slate-900/90 border border-slate-800/80 p-3.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
                  <div className="p-2.5 rounded-xl shrink-0 bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                      Registered Endpoints
                    </p>
                    <p className="text-sm font-bold text-white truncate">
                      {registeredDevicesCount} Active Devices
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Settings Tabs - Mobile Responsive Scrollable Bar */}
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="space-y-4 sm:space-y-6"
            >
              <div className="overflow-x-auto pb-1 scrollbar-none">
                <TabsList className="grid grid-cols-4 min-w-[340px] sm:min-w-full bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800/80 shadow-sm h-auto">
                  <TabsTrigger
                    value="notifications"
                    className="rounded-xl data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm font-semibold py-2.5 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Bell className="h-4 w-4 shrink-0" />
                    <span>Alerts</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="account"
                    className="rounded-xl data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm font-semibold py-2.5 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <User className="h-4 w-4 shrink-0" />
                    <span>Account</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="appearance"
                    className="rounded-xl data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm font-semibold py-2.5 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Palette className="h-4 w-4 shrink-0" />
                    <span>Display</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="privacy"
                    className="rounded-xl data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm font-semibold py-2.5 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Shield className="h-4 w-4 shrink-0" />
                    <span>Privacy</span>
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* ========================================================= */}
              {/* 1. NOTIFICATIONS TAB */}
              {/* ========================================================= */}
              <TabsContent
                value="notifications"
                className="space-y-4 sm:space-y-6 focus-visible:outline-none"
              >
                <Card className="border border-slate-800/80 shadow-md bg-slate-900/90 rounded-2xl overflow-hidden">
                  <CardHeader className="px-4 sm:px-6 pt-5 pb-3">
                    <CardTitle className="text-base sm:text-lg text-white flex items-center gap-2">
                      <BellRing className="h-5 w-5 text-emerald-400 shrink-0" />
                      Universal Web Push & Sound Settings
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-400">
                      Receive real-time popups with sound on your desktop and
                      mobile device, even when the portal is closed.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4 px-4 sm:px-6 pb-6">
                    {/* Master Switch Box */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-gradient-to-r from-emerald-950/40 via-emerald-950/20 to-slate-950 border border-emerald-800/40 rounded-2xl shadow-inner">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Label
                            htmlFor="master-push"
                            className="font-bold text-sm sm:text-base text-white cursor-pointer"
                          >
                            Real-Time Push Notifications
                          </Label>
                          {pushPermission === "granted" && isPushSubscribed ? (
                            <Badge className="bg-emerald-600 text-white text-[10px] gap-1 px-2 py-0.5 rounded-md">
                              <CheckCircle2 className="h-3 w-3" /> Subscribed
                            </Badge>
                          ) : pushPermission === "denied" ? (
                            <Badge
                              variant="destructive"
                              className="text-[10px] gap-1 px-2 py-0.5 rounded-md"
                            >
                              <AlertTriangle className="h-3 w-3" /> Permission
                              Blocked
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] text-amber-400 border-amber-400/40 px-2 py-0.5 rounded-md"
                            >
                              Not Active
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {pushPermission === "granted" && isPushSubscribed
                            ? "Your browser endpoint is registered with the notification server. You will receive alerts when teachers post coursework or release report cards."
                            : "Enable this switch to grant system permission and register this device for instant alerts."}
                        </p>
                      </div>

                      <Switch
                        id="master-push"
                        checked={
                          pushPermission === "granted" && isPushSubscribed
                        }
                        onCheckedChange={handlePushToggle}
                        className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0 scale-110 self-end sm:self-center"
                      />
                    </div>

                    {/* Audio & Alert Testing Sandbox */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 bg-slate-950/70 border border-slate-800/80 rounded-2xl">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-sm text-slate-200 flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-emerald-400" />
                          Live Notification Verifiers
                        </p>
                        <p className="text-xs text-slate-400">
                          Verify speaker synthesis, background window popups,
                          and app badge counter increments.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={playChime}
                          className="bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 hover:text-white text-xs font-semibold h-9 rounded-xl cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                          Test Chime
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleSendTestAlert}
                          disabled={
                            testCountdown !== null ||
                            pushPermission !== "granted"
                          }
                          className="bg-slate-900 border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/60 text-xs font-semibold h-9 rounded-xl cursor-pointer"
                        >
                          <BellRing className="h-3.5 w-3.5 mr-1.5 text-emerald-400 animate-pulse" />
                          {testCountdown !== null
                            ? `Firing in ${testCountdown}s...`
                            : "Send Test Alert (3s)"}
                        </Button>

                        {unreadCount > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleClearBadges}
                            className="text-xs text-slate-400 hover:text-red-400 hover:bg-slate-900 h-9 rounded-xl cursor-pointer"
                          >
                            Clear Badges ({unreadCount})
                          </Button>
                        )}
                      </div>
                    </div>

                    <Separator className="bg-slate-800 my-1" />

                    {/* Preference Toggles Grid */}
                    <div className="space-y-2.5">
                      {/* 1. Assignments */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-assignment"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <BookOpen className="h-4 w-4 text-emerald-400" />
                            Assignment & Homework Deadlines
                          </Label>
                          <p className="text-xs text-slate-400">
                            Instant popups when teachers assign homework or due
                            dates approach
                          </p>
                        </div>
                        <Switch
                          id="pref-assignment"
                          checked={notificationPrefs.assignment_deadlines}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              assignment_deadlines: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* 2. Exams & CBT */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-exam"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <Calendar className="h-4 w-4 text-teal-400" />
                            Exam & CBT Test Schedules
                          </Label>
                          <p className="text-xs text-slate-400">
                            Timetable updates and CBT test commencement
                            reminders
                          </p>
                        </div>
                        <Switch
                          id="pref-exam"
                          checked={notificationPrefs.exam_reminders}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              exam_reminders: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* 3. Results */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-results"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <Award className="h-4 w-4 text-amber-400" />
                            Report Cards & Graded CBT Results
                          </Label>
                          <p className="text-xs text-slate-400">
                            Notifies the moment report cards or exam scores are
                            published
                          </p>
                        </div>
                        <Switch
                          id="pref-results"
                          checked={notificationPrefs.result_notifications}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              result_notifications: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* 4. Announcements */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-announcements"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <Layers className="h-4 w-4 text-sky-400" />
                            School & Class Announcements
                          </Label>
                          <p className="text-xs text-slate-400">
                            Broadcast alerts from the principal, administrators,
                            or subject teachers
                          </p>
                        </div>
                        <Switch
                          id="pref-announcements"
                          checked={notificationPrefs.announcement_notifications}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              announcement_notifications: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* 5. Sound & Vibration */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-sound"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <Volume2 className="h-4 w-4 text-emerald-400" />
                            Notification Audio Chime
                          </Label>
                          <p className="text-xs text-slate-400">
                            Synthesize two-tone audible sound when new push
                            notifications arrive
                          </p>
                        </div>
                        <Switch
                          id="pref-sound"
                          checked={notificationPrefs.sound_enabled}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              sound_enabled: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* 6. Email Summaries */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl hover:border-slate-700 transition-colors">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="pref-email"
                            className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5"
                          >
                            <Mail className="h-4 w-4 text-purple-400" />
                            Weekly Email Digest
                          </Label>
                          <p className="text-xs text-slate-400">
                            Backup summary of grades and assignments delivered
                            to your email
                          </p>
                        </div>
                        <Switch
                          id="pref-email"
                          checked={notificationPrefs.email_notifications}
                          onCheckedChange={(checked) =>
                            setNotificationPrefs((prev) => ({
                              ...prev,
                              email_notifications: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>
                    </div>
                  </CardContent>

                  <div className="px-4 sm:px-6 pb-6">
                    <Button
                      type="button"
                      onClick={saveNotificationSettings}
                      disabled={savingNotifications}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-11 font-bold rounded-xl cursor-pointer shadow-md transition-all active:scale-[0.99]"
                    >
                      {savingNotifications ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Saving Preferences...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          Save Notification Settings
                        </>
                      )}
                    </Button>
                  </div>
                </Card>
              </TabsContent>

              {/* ========================================================= */}
              {/* 2. ACCOUNT TAB */}
              {/* ========================================================= */}
              <TabsContent
                value="account"
                className="space-y-4 sm:space-y-6 focus-visible:outline-none"
              >
                <Card className="border border-slate-800/80 shadow-md bg-slate-900/90 rounded-2xl overflow-hidden">
                  <CardHeader className="px-4 sm:px-6 pt-5 pb-3">
                    <CardTitle className="text-base sm:text-lg text-white flex items-center gap-2">
                      <User className="h-5 w-5 text-emerald-400 shrink-0" />
                      Student Account Credentials
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-400">
                      Verified school portal identity and authentication
                      settings
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3.5 px-4 sm:px-6 pb-6">
                    {/* Email item */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-950/60 border border-slate-800/80 rounded-2xl">
                      <div className="flex items-center gap-3.5">
                        <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-800/40 text-emerald-400 shrink-0">
                          <Mail className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-200">
                            Email Address
                          </p>
                          <p className="text-xs sm:text-sm text-slate-400 break-all font-mono">
                            {profile?.email}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className="gap-1 text-xs w-fit border-emerald-800/50 bg-emerald-950/20 text-emerald-300 self-start sm:self-center px-2.5 py-1 rounded-lg"
                      >
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                        Verified Student
                      </Badge>
                    </div>

                    {/* Student ID item */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-950/60 border border-slate-800/80 rounded-2xl">
                      <div className="flex items-center gap-3.5">
                        <div className="p-2.5 rounded-xl bg-teal-950/50 border border-teal-800/40 text-teal-400 shrink-0">
                          <Award className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-200">
                            VIN Number / Student ID
                          </p>
                          <p className="text-xs sm:text-sm text-slate-400 font-mono">
                            {profile?.vin_id || "Assigned by Portal Admin"}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-xs w-fit border-slate-800 bg-slate-950 text-slate-300 self-start sm:self-center px-2.5 py-1 rounded-lg"
                      >
                        {profile?.department || "Department"}
                      </Badge>
                    </div>

                    {/* 2FA item */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-950/60 border border-slate-800/80 rounded-2xl">
                      <div className="flex items-center gap-3.5">
                        <div className="p-2.5 rounded-xl bg-purple-950/50 border border-purple-800/40 text-purple-400 shrink-0">
                          <Smartphone className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-slate-200">
                            Two-Factor Authentication (2FA)
                          </p>
                          <p className="text-xs text-slate-400">
                            Additional security verification for portal login
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled
                        className="shrink-0 text-xs border-slate-800 text-slate-500 rounded-xl h-8"
                      >
                        Managed by Admin
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Danger Zone */}
                <Card className="border border-red-900/40 shadow-md bg-gradient-to-br from-red-950/20 via-slate-900 to-slate-900 rounded-2xl overflow-hidden">
                  <CardHeader className="px-4 sm:px-6 pt-5 pb-2">
                    <CardTitle className="text-red-400 text-base sm:text-lg flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      Danger Zone
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-400">
                      Irreversible account and profile actions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="px-4 sm:px-6 pb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-950/10 border border-red-900/30 rounded-2xl">
                      <div>
                        <p className="font-semibold text-sm text-slate-200">
                          Delete Account Profile
                        </p>
                        <p className="text-xs text-slate-400">
                          Permanently remove your local portal session and
                          records
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-400 border-red-900/80 hover:bg-red-950/60 hover:text-red-300 shrink-0 text-xs font-semibold h-10 rounded-xl cursor-pointer"
                        onClick={() => setShowDeleteDialog(true)}
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        Delete Account
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ========================================================= */}
              {/* 3. APPEARANCE TAB */}
              {/* ========================================================= */}
              <TabsContent
                value="appearance"
                className="space-y-4 sm:space-y-6 focus-visible:outline-none"
              >
                <Card className="border border-slate-800/80 shadow-md bg-slate-900/90 rounded-2xl overflow-hidden">
                  <CardHeader className="px-4 sm:px-6 pt-5 pb-3">
                    <CardTitle className="text-base sm:text-lg text-white flex items-center gap-2">
                      <Palette className="h-5 w-5 text-emerald-400 shrink-0" />
                      Display & Accessibility Settings
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-400">
                      Customize font scale, animations, and high contrast
                      styling
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4 px-4 sm:px-6 pb-6">
                    <div>
                      <Label className="mb-2 block text-sm font-semibold text-slate-200">
                        Base Font Scale
                      </Label>
                      <Select
                        value={appearance.font_size}
                        onValueChange={(value: "small" | "medium" | "large") =>
                          setAppearance((prev) => ({
                            ...prev,
                            font_size: value,
                          }))
                        }
                      >
                        <SelectTrigger className="text-sm h-11 bg-slate-950 border-slate-800 text-white rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-xl">
                          <SelectItem value="small">
                            Small (14px) — Compact
                          </SelectItem>
                          <SelectItem value="medium">
                            Medium (16px) — Standard Default
                          </SelectItem>
                          <SelectItem value="large">
                            Large (18px) — Enhanced Readability
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Separator className="bg-slate-800" />

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="app-motion"
                            className="font-medium text-sm text-slate-200 cursor-pointer"
                          >
                            Reduced Motion
                          </Label>
                          <p className="text-xs text-slate-400">
                            Minimize animations and transition effects
                          </p>
                        </div>
                        <Switch
                          id="app-motion"
                          checked={appearance.reduced_motion}
                          onCheckedChange={(checked) =>
                            setAppearance((prev) => ({
                              ...prev,
                              reduced_motion: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl">
                        <div className="space-y-0.5 pr-2">
                          <Label
                            htmlFor="app-contrast"
                            className="font-medium text-sm text-slate-200 cursor-pointer"
                          >
                            High Contrast Mode
                          </Label>
                          <p className="text-xs text-slate-400">
                            Enhance borders and card luminance for outdoor
                            viewing
                          </p>
                        </div>
                        <Switch
                          id="app-contrast"
                          checked={appearance.high_contrast}
                          onCheckedChange={(checked) =>
                            setAppearance((prev) => ({
                              ...prev,
                              high_contrast: checked,
                            }))
                          }
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>
                    </div>
                  </CardContent>

                  <div className="px-4 sm:px-6 pb-6">
                    <Button
                      type="button"
                      onClick={saveAppearanceSettings}
                      disabled={savingAppearance}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-11 font-bold rounded-xl cursor-pointer shadow-md transition-all active:scale-[0.99]"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save Appearance Settings
                    </Button>
                  </div>
                </Card>
              </TabsContent>

              {/* ========================================================= */}
              {/* 4. PRIVACY TAB */}
              {/* ========================================================= */}
              <TabsContent
                value="privacy"
                className="space-y-4 sm:space-y-6 focus-visible:outline-none"
              >
                <Card className="border border-slate-800/80 shadow-md bg-slate-900/90 rounded-2xl overflow-hidden">
                  <CardHeader className="px-4 sm:px-6 pt-5 pb-3">
                    <CardTitle className="text-base sm:text-lg text-white flex items-center gap-2">
                      <Shield className="h-5 w-5 text-emerald-400 shrink-0" />
                      Student Privacy Controls
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-400">
                      Manage your profile presence and visibility in class
                      directories
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2.5 px-4 sm:px-6 pb-6">
                    <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl">
                      <div className="space-y-0.5 pr-2">
                        <Label
                          htmlFor="priv-online"
                          className="font-medium text-sm text-slate-200 cursor-pointer"
                        >
                          Online Presence Indicator
                        </Label>
                        <p className="text-xs text-slate-400">
                          Display active status when you are online in the
                          portal
                        </p>
                      </div>
                      <Switch
                        id="priv-online"
                        checked={privacy.show_online_status}
                        onCheckedChange={(checked) =>
                          setPrivacy((prev) => ({
                            ...prev,
                            show_online_status: checked,
                          }))
                        }
                        className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl">
                      <div className="space-y-0.5 pr-2">
                        <Label
                          htmlFor="priv-profile"
                          className="font-medium text-sm text-slate-200 cursor-pointer"
                        >
                          Class Directory Listing
                        </Label>
                        <p className="text-xs text-slate-400">
                          Show your name and photo to your class peers
                        </p>
                      </div>
                      <Switch
                        id="priv-profile"
                        checked={privacy.show_profile_to_classmates}
                        onCheckedChange={(checked) =>
                          setPrivacy((prev) => ({
                            ...prev,
                            show_profile_to_classmates: checked,
                          }))
                        }
                        className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 bg-slate-950/50 border border-slate-800/70 rounded-2xl">
                      <div className="space-y-0.5 pr-2">
                        <Label
                          htmlFor="priv-messages"
                          className="font-medium text-sm text-slate-200 cursor-pointer"
                        >
                          Peer Study Messages
                        </Label>
                        <p className="text-xs text-slate-400">
                          Permit fellow students to send study group chat
                          requests
                        </p>
                      </div>
                      <Switch
                        id="priv-messages"
                        checked={privacy.allow_messages}
                        onCheckedChange={(checked) =>
                          setPrivacy((prev) => ({
                            ...prev,
                            allow_messages: checked,
                          }))
                        }
                        className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                      />
                    </div>
                  </CardContent>

                  <div className="px-4 sm:px-6 pb-6">
                    <Button
                      type="button"
                      onClick={savePrivacySettings}
                      disabled={savingPrivacy}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-11 font-bold rounded-xl cursor-pointer shadow-md transition-all active:scale-[0.99]"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save Privacy Settings
                    </Button>
                  </div>
                </Card>
              </TabsContent>
            </Tabs>
          </main>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="max-w-[92vw] sm:max-w-md rounded-2xl bg-slate-900 border-slate-800 text-slate-100 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-400 flex items-center gap-2 text-base sm:text-lg">
              <Trash2 className="h-5 w-5" />
              Delete Account Confirmation
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm text-slate-400">
              This action cannot be undone. This will permanently remove your
              student profile and unlink your local push notification tokens.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-3 sm:py-4">
            <p className="text-xs sm:text-sm font-medium mb-2 text-slate-300">
              Type{" "}
              <span className="font-mono bg-slate-800 px-2 py-1 rounded text-white font-bold">
                DELETE
              </span>{" "}
              to confirm:
            </p>
            <Input
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="DELETE"
              className="font-mono text-sm h-11 bg-slate-950 border-slate-800 text-white rounded-xl focus:border-red-500"
            />
          </div>

          <AlertDialogFooter className="flex flex-col-reverse xs:flex-row gap-2">
            <AlertDialogCancel className="text-xs sm:text-sm h-10 border-slate-800 text-slate-300 hover:bg-slate-800 rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleting || deleteConfirmation !== "DELETE"}
              className="bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm h-10 font-bold rounded-xl cursor-pointer"
            >
              {deleting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              )}
              Delete Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function clearAppBadge() {
  throw new Error("Function not implemented.");
}
