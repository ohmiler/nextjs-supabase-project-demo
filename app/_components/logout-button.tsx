"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type LogoutButtonProps = {
  /** `nav` = text link style in header; `default` = bordered button on pages */
  variant?: "default" | "nav";
};

const variantClasses: Record<NonNullable<LogoutButtonProps["variant"]>, string> =
  {
    default:
      "rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60",
    nav: "text-zinc-600 transition-colors hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60",
  };

export function LogoutButton({ variant = "default" }: LogoutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("[auth.signOut]", error.message);
      setPending(false);
      return;
    }

    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      aria-busy={pending}
      aria-disabled={pending}
      aria-label={pending ? "Signing out" : "Log out"}
      className={variantClasses[variant]}
    >
      {pending ? "Signing out…" : "Log out"}
    </button>
  );
}
