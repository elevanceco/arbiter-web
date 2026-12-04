"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Menu,
  LayoutDashboard,
  FileText,
  Building2,
  Settings,
  LogOut,
  ChevronRight,
} from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import LogoTextOnly from "../ui/LogoTextOnly";
import { authClient } from "@/lib/auth/auth-client";

interface AppHeaderProps {
  user: {
    name: string;
    email: string;
    image?: string | null;
  };
  organization: {
    name: string;
    slug: string;
  };
  role: string;
}

export function AppHeader({ user, organization, role }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [open, setOpen] = useState(false);

  const firstName = user.name?.split(" ")[0] || "there";

  const handleLogout = async () => {
    await authClient.signOut();
    router.push("/login");
  };

  const navItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "RFQs",
      href: "/events",
      icon: FileText,
    },
    {
      name: "Suppliers",
      href: "/suppliers",
      icon: Building2,
    },
  ];

  // ---------------------------------------------------------------------------
  // Context-aware header
  // ---------------------------------------------------------------------------

  const getPageContext = () => {
    if (pathname === "/dashboard") {
      return {
        title: `Welcome back, ${firstName}`,
        description: "Here's what's happening with your sourcing.",
      };
    }

    if (pathname === "/events") {
      return {
        title: "RFQs",
        description: "Manage your sourcing activities.",
      };
    }

    if (pathname === "/events/new") {
      return {
        title: "Create RFQ",
        description: "Set up a new sourcing event.",
      };
    }

    if (pathname.endsWith("/quotations")) {
      return {
        title: "Quotation comparison",
        description: "Review and compare supplier quotations.",
      };
    }

    if (pathname.endsWith("/suppliers")) {
      return {
        title: "Suppliers",
        description: "Manage suppliers invited to this RFQ.",
      };
    }

    if (pathname.endsWith("/award")) {
      return {
        title: "Award decision",
        description: "Review and finalize your sourcing decision.",
      };
    }

    if (pathname.endsWith("/edit")) {
      return {
        title: "Edit RFQ",
        description: "Update your sourcing requirements.",
      };
    }

    if (pathname.startsWith("/events/")) {
      return {
        title: "RFQ workspace",
        description: "Manage details, suppliers, and quotations.",
      };
    }

    if (pathname.startsWith("/suppliers")) {
      return {
        title: "Supplier directory",
        description: "Manage your supplier relationships.",
      };
    }

    if (pathname.startsWith("/settings")) {
      return {
        title: "Settings",
        description: "Manage your workspace preferences.",
      };
    }

    return {
      title: "Arbiter",
      description: "Your sourcing workspace.",
    };
  };

  const pageContext = getPageContext();

  const showCreateRFQ = pathname === "/dashboard";

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      {/* ------------------------------------------------------------------ */}
      {/* Mobile navigation                                                  */}
      {/* ------------------------------------------------------------------ */}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          className="ml-3 flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </SheetTrigger>

        <SheetContent
          side="left"
          className="flex w-72 flex-col border-r border-slate-800 bg-slate-950 p-0 text-slate-300"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Arbiter navigation</SheetTitle>
          </SheetHeader>

          {/* Branding */}
          <div className="flex h-16 shrink-0 items-center border-b border-slate-800 px-6">
            <Link
              href="/dashboard"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5"
            >
              <Image
                src="/logo.png"
                alt="Arbiter"
                width={28}
                height={28}
                className="h-7 w-7 rounded"
                priority
              />

              <LogoTextOnly isDarkMode />
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Workspace
            </p>

            {navItems.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <item.icon
                    className={`h-4.5 w-4.5 ${
                      isActive ? "text-blue-100" : "text-slate-500"
                    }`}
                  />

                  {item.name}
                </Link>
              );
            })}

            <div className="mt-6 border-t border-slate-800 pt-5">
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  pathname.startsWith("/settings")
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Settings className="h-4.5 w-4.5 text-slate-500" />
                Settings
              </Link>
            </div>
          </nav>

          {/* Mobile account section */}
          <div className="border-t border-slate-800 p-4">
            <div className="mb-4 flex items-center gap-3 px-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">
                {user.name
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {user.name}
                </p>

                <p className="truncate text-xs text-slate-500">
                  {organization.name}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-400"
            >
              <LogOut className="h-4.5 w-4.5" />
              Log out
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ------------------------------------------------------------------ */}
      {/* Main header                                                        */}
      {/* ------------------------------------------------------------------ */}

      <div className="flex min-w-0 flex-1 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Page context */}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900 sm:text-base">
              {pageContext.title}
            </h1>
          </div>

          <p className="mt-0.5 hidden truncate text-xs text-slate-500 sm:block">
            {pageContext.description}
          </p>
        </div>

        {/* Right side */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
          {showCreateRFQ && (
            <Button size="sm">
              <Link href="/events/new">
                <span>Create RFQ</span>
              </Link>
            </Button>
          )}

          {/* Desktop organization / account context */}
          <div className="hidden items-center gap-3 border-l border-slate-200 pl-4 md:flex lg:pl-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
              {user.name
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>

            <div className="hidden min-w-0 lg:block">
              <p className="max-w-36 truncate text-xs font-medium text-slate-800">
                {organization.name}
              </p>

              <p className="text-[11px] capitalize text-slate-500">
                {role.replace(/_/g, " ").toLowerCase()}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
