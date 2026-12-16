import { useState, useMemo } from "react";
import { CheckCircle2, Calendar, Mail, Pencil, Check, X, ShieldCheck, Sparkles } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/useAuthStore";
import { useUserStats } from "@/hooks/user/useUserStats";
import GoogleIcon from "@/assets/google.svg";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { toast } from "sonner";

export interface UserProfileCardProps {
  className?: string;
  editable?: boolean;
  showMemberSince?: boolean;
  memberSinceFormat?: "short" | "full";
  rightSlot?: React.ReactNode;
}

export const formatMemberSinceDate = (dateStr?: string, format: "short" | "full" = "short"): string => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return format === "full"
      ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
      : d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  } catch {
    return "";
  }
};

export const UserProfileCard = ({
  className,
  editable = false,
  showMemberSince = true,
  memberSinceFormat = "short",
  rightSlot,
}: UserProfileCardProps) => {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();
  const { data: stats, isLoading: isStatsLoading } = useUserStats();

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || "");

  const displayName = user?.name || stats?.name || "Guest";
  const displayEmail = user?.email || stats?.email || "";
  const displayAvatar = user?.avatar || stats?.avatar || GoogleIcon;
  const provider = stats?.provider ?? user?.provider;
  const isVerified = user?.isVerified ?? stats?.isVerified ?? false;
  const tier = (stats?.tier || "free").toLowerCase();
  const memberSince = stats?.memberSince ?? user?.createdAt;
  const formattedMemberSince = formatMemberSinceDate(memberSince, memberSinceFormat);

  const initials = useMemo(() => {
    if (!displayName || displayName === "Guest") return "NS";
    return displayName
      .split(" ")
      .map((p) => p[0])
      .filter(Boolean)
      .join("")
      .slice(0, 2)
      .toUpperCase() || "NS";
  }, [displayName]);

  const { mutate: saveName, isPending: isSaving } = useMutation({
    mutationFn: async (name: string) => {
      const res = await api.put("/user/profile", { name });
      return res.data;
    },
    onSuccess: (data) => {
      updateUser({ name: data.user.name });
      queryClient.invalidateQueries({ queryKey: ["user", "stats"] });
      setIsEditingName(false);
      toast.success("Name updated successfully");
    },
    onError: () => toast.error("Failed to update name"),
  });

  const handleStartEdit = () => {
    setNameInput(displayName);
    setIsEditingName(true);
  };

  const handleCancelEdit = () => {
    setNameInput(displayName);
    setIsEditingName(false);
  };

  const handleConfirmEdit = () => {
    if (!nameInput.trim() || isSaving) return;
    saveName(nameInput.trim());
  };

  const neutralBadge =
    "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--text-main)] border border-[var(--divider)]";

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--card)] border border-[var(--divider)] transition-all",
        className
      )}
    >
      <div className="flex items-center gap-4 min-w-0 flex-1">
        {/* Avatar with optional verification ring */}
        <div className="relative shrink-0">
          <Avatar className="h-14 w-14 border-2 border-[color-mix(in_srgb,var(--accent-strong)_35%,transparent)] shadow-sm">
            <AvatarImage src={displayAvatar} referrerPolicy="no-referrer" />
            <AvatarFallback className="bg-[var(--accent-soft)] text-[var(--accent-strong)] font-bold text-base">
              {initials}
            </AvatarFallback>
          </Avatar>
          {isVerified && (
            <div
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[var(--card)] flex items-center justify-center text-white shadow-sm"
              title="Verified Account"
            >
              <ShieldCheck size={11} strokeWidth={2.5} />
            </div>
          )}
        </div>

        {/* User identification and meta badges */}
        <div className="min-w-0 flex-1">
          {/* Display name with inline edit support */}
          <div className="flex items-center gap-2 mb-0.5">
            {isEditingName ? (
              <div className="flex items-center gap-2 flex-1 max-w-sm">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleConfirmEdit();
                    if (e.key === "Escape") handleCancelEdit();
                  }}
                  className="flex-1 text-sm font-semibold bg-[var(--surface-muted)] border border-[color-mix(in_srgb,var(--accent-strong)_50%,transparent)] rounded-lg px-2.5 py-1 text-[var(--text-strong)] outline-none focus:ring-1 focus:ring-[var(--ring)]"
                  maxLength={50}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleConfirmEdit}
                  disabled={isSaving || !nameInput.trim()}
                  className="p-1 rounded-lg hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 transition-colors disabled:opacity-40 cursor-pointer"
                  title="Save name"
                >
                  <Check size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="p-1 rounded-lg hover:bg-[var(--surface-ghost)] text-[var(--muted-text)] transition-colors cursor-pointer"
                  title="Cancel edit"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <>
                <p className="font-semibold text-[var(--text-strong)] truncate text-[15px]">{displayName}</p>
                {editable && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="p-1 rounded-md text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors shrink-0 cursor-pointer"
                    title="Edit display name"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </>
            )}
          </div>

          {/* Email */}
          <p className="text-sm text-[var(--muted-text)] truncate mb-2">
            {displayEmail || (isStatsLoading ? "Loading..." : "No email associated")}
          </p>

          {/* Badges: Verified status, Provider, Member since */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border",
                isVerified
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
              )}
            >
              <CheckCircle2 size={10} />
              {isVerified ? "Verified" : "Unverified"}
            </span>

            {provider === "google" ? (
              <span className={neutralBadge}>
                <img src={GoogleIcon} alt="" className="h-2.5 w-2.5" />
                Google
              </span>
            ) : (
              <span className={neutralBadge}>
                <Mail size={10} />
                Email
              </span>
            )}

            {showMemberSince && formattedMemberSince && (
              <span className={neutralBadge}>
                <Calendar size={10} />
                Since {formattedMemberSince}
              </span>
            )}

            {/* Plan Tier Badge */}
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize border",
                tier === "enterprise"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-strong)] border-[color-mix(in_srgb,var(--accent-strong)_25%,transparent)]"
                  : tier === "pro"
                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                    : "bg-[var(--surface-muted)] text-[var(--muted-text)] border-[var(--divider)]"
              )}
            >
              <Sparkles size={10} />
              {tier} Tier
            </span>
          </div>
        </div>
      </div>

      {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
};

export default UserProfileCard;
