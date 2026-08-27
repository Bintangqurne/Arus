"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  ChevronRight,
  ChevronsUpDown,
  CircleUserRound,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { logout } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

type DashboardUser = {
  name: string;
  email: string;
};

type DashboardStorage = {
  connected: boolean;
  title?: string;
  spreadsheetUrl?: string;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";
}

export function DashboardShell({
  children,
  user,
  storage,
}: {
  children: ReactNode;
  user: DashboardUser;
  storage: DashboardStorage;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [transactionsOpen, setTransactionsOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const initials = getInitials(user.name);
  const onProfilePage = pathname === "/dashboard/profile";
  const onSummaryPage = pathname === "/dashboard/ringkasan" || pathname === "/dashboard";
  const onAddTransactionPage = pathname === "/dashboard/transaksi/tambah";
  const onTransactionHistoryPage = pathname === "/dashboard/transaksi/riwayat";
  const onTransactionPage = pathname.startsWith("/dashboard/transaksi");
  const onBudgetPage = pathname === "/dashboard/anggaran";
  const onGoogleSheetPage = pathname === "/dashboard/google-sheet";
  const pageTitle = onProfilePage
    ? "Profil"
    : onAddTransactionPage
      ? "Tambah transaksi"
      : onTransactionHistoryPage
        ? "Riwayat transaksi"
        : onBudgetPage
          ? "Anggaran"
          : onGoogleSheetPage
            ? "Google Sheet"
            : "Ringkasan";

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    function closeProfile(event: PointerEvent) {
      if (!profileRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }

    function closeWithEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeProfile);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeProfile);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => !current);
  }

  function openTransactions() {
    if (collapsed) {
      setCollapsed(false);
    }
    setTransactionsOpen((current) => !current);
  }

  const sidebar = (
    <>
      <div className="app-sidebar-header">
        <Link className="app-sidebar-logo" href="/dashboard" title="Arus">
          <span className="app-sidebar-logo-mark">
            <Image
              alt="Logo Arus"
              className="app-sidebar-logo-image"
              height={1254}
              priority
              src="/logo/Arus.png?v=20260827-2"
              width={1254}
            />
          </span>
          <span className="app-sidebar-logo-copy">
            <strong>Arus</strong>
            <small>Kelola keuangan pribadi</small>
          </span>
        </Link>
        <button
          aria-label={collapsed ? "Perluas sidebar" : "Perkecil sidebar"}
          className="app-sidebar-collapse"
          onClick={toggleCollapsed}
          title={collapsed ? "Perluas sidebar" : "Perkecil sidebar"}
          type="button"
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </button>
        <button
          aria-label="Tutup menu"
          className="app-sidebar-mobile-close"
          onClick={() => setMobileOpen(false)}
          type="button"
        >
          <X />
        </button>
      </div>

      <div className="app-sidebar-scroll">
        <nav className="app-sidebar-nav" aria-label="Navigasi utama">
          <section className="app-nav-group">
            <p className="app-nav-group-label">Menu utama</p>
            <Link
              className={`app-nav-button ${onSummaryPage ? "active" : ""}`}
              href="/dashboard/ringkasan"
              title="Ringkasan"
            >
              <LayoutDashboard aria-hidden="true" />
              <span>Ringkasan</span>
            </Link>

            <button
              aria-expanded={transactionsOpen}
              className={`app-nav-button ${onTransactionPage ? "active" : ""}`}
              onClick={openTransactions}
              title="Transaksi"
              type="button"
            >
              <ArrowLeftRight aria-hidden="true" />
              <span>Transaksi</span>
              <ChevronRight
                aria-hidden="true"
                className={`app-nav-chevron ${transactionsOpen ? "open" : ""}`}
              />
            </button>
            <div
              className={`app-nav-submenu ${transactionsOpen && !collapsed ? "open" : ""}`}
            >
              <Link
                className={onAddTransactionPage ? "active" : ""}
                href="/dashboard/transaksi/tambah"
              >
                Tambah transaksi
              </Link>
              <Link
                className={onTransactionHistoryPage ? "active" : ""}
                href="/dashboard/transaksi/riwayat"
              >
                Riwayat transaksi
              </Link>
            </div>

            <Link
              className={`app-nav-button ${onBudgetPage ? "active" : ""}`}
              href="/dashboard/anggaran"
              title="Anggaran"
            >
              <PiggyBank aria-hidden="true" />
              <span>Anggaran</span>
            </Link>
            <Link
              className={`app-nav-button ${onGoogleSheetPage ? "active" : ""}`}
              href="/dashboard/google-sheet"
              title="Google Sheet"
            >
              <FileSpreadsheet aria-hidden="true" />
              <span>Google Sheet</span>
            </Link>
          </section>

          <section className="app-nav-group">
            <p className="app-nav-group-label">Akun</p>
            <Link
              className={`app-nav-button ${onProfilePage ? "active" : ""}`}
              href="/dashboard/profile"
              title="Profil"
            >
              <CircleUserRound aria-hidden="true" />
              <span>Profil</span>
            </Link>
          </section>
        </nav>
      </div>

      <div className="app-sidebar-footer" ref={profileRef}>
        {profileOpen && (
          <div className="app-profile-menu">
            <div className="app-profile-menu-user">
              <span className="app-user-avatar">{initials}</span>
              <span>
                <strong>{user.name}</strong>
                <small>{user.email || "Akun Google"}</small>
              </span>
            </div>
            <div className="app-profile-menu-separator" />
            <Link href="/dashboard/profile">
              <UserRound aria-hidden="true" />
              Profil
            </Link>
            <form action={logout}>
              <SubmitButton
                className="app-profile-menu-action danger"
                pendingLabel="Keluar..."
              >
                <LogOut aria-hidden="true" />
                Keluar
              </SubmitButton>
            </form>
          </div>
        )}
        <button
          aria-expanded={profileOpen}
          className="app-user-trigger"
          onClick={() => setProfileOpen((current) => !current)}
          title={user.name}
          type="button"
        >
          <span className="app-user-avatar">{initials}</span>
          <span className="app-user-copy">
            <strong>{user.name}</strong>
            <small>{user.email || "Akun Google"}</small>
          </span>
          <ChevronsUpDown aria-hidden="true" className="app-user-chevron" />
        </button>
      </div>

      <button
        aria-label={collapsed ? "Perluas sidebar" : "Perkecil sidebar"}
        className="app-sidebar-rail"
        onClick={toggleCollapsed}
        type="button"
      />
    </>
  );

  return (
    <div className={`app-dashboard-frame ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside
        className={`app-sidebar ${mobileOpen ? "mobile-open" : ""}`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) {
            setMobileOpen(false);
            setProfileOpen(false);
          }
        }}
      >
        {sidebar}
      </aside>

      <button
        aria-label="Tutup menu"
        className={`app-mobile-overlay ${mobileOpen ? "open" : ""}`}
        onClick={() => setMobileOpen(false)}
        type="button"
      />

      <section className="app-dashboard-stage">
        <header className="app-dashboard-topbar">
          <div className="app-topbar-title">
            <button
              aria-label="Buka menu"
              className="app-mobile-menu-trigger"
              onClick={() => setMobileOpen(true)}
              type="button"
            >
              <Menu />
            </button>
            {onProfilePage ? <UserRound aria-hidden="true" /> : <LayoutDashboard aria-hidden="true" />}
            <span>{pageTitle}</span>
          </div>
          <div className="app-topbar-actions">
            <span className={`app-connection-pill ${storage.connected ? "connected" : ""}`}>
              <i />
              {storage.connected ? "Sheet terhubung" : "Belum terhubung"}
            </span>
            {storage.spreadsheetUrl && (
              <a href={storage.spreadsheetUrl} rel="noreferrer" target="_blank">
                <FileSpreadsheet aria-hidden="true" />
                <span>Buka Sheet</span>
                <ExternalLink aria-hidden="true" />
              </a>
            )}
            <Link className="app-topbar-avatar" href="/dashboard/profile" title="Profil">
              {initials}
            </Link>
          </div>
        </header>
        <div className="app-dashboard-page">{children}</div>
      </section>
    </div>
  );
}
