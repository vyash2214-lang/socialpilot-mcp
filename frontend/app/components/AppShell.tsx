"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import { getSocialPilotCurrentUser } from "../lib/socialpilot-api";

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup";

  const [checkingAuth, setCheckingAuth] = useState(!isAuthPage);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    if (isAuthPage) {
      setCheckingAuth(false);
      return;
    }

    let active = true;

    async function checkAuthentication() {
      setCheckingAuth(true);

      try {
        await getSocialPilotCurrentUser();

        if (active) {
          setAuthenticated(true);
        }
      } catch {
        if (active) {
          setAuthenticated(false);
          router.replace("/login");
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }

    checkAuthentication();

    return () => {
      active = false;
    };
  }, [isAuthPage, pathname, router]);

  if (isAuthPage) {
    return (
      <main className="min-h-screen w-full">
        {children}
      </main>
    );
  }

  if (checkingAuth || !authenticated) {
    return (
      <main className="min-h-screen bg-[#0B0B0B] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-4 border-white/10 border-t-[#FF641F] animate-spin" />

          <p className="text-sm text-white/50">
            Checking your SocialPilot session...
          </p>
        </div>
      </main>
    );
  }

  return (
    <>
      <Sidebar />

      <div className="min-h-screen md:ml-[250px]">
        {children}
      </div>
    </>
  );
}