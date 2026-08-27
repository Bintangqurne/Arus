import type { Metadata } from "next";

import { DashboardShell } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/current-user";
import { getStorageConfig } from "@/lib/secure-store";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  const storage = await getStorageConfig(user.id);

  return (
    <DashboardShell
      storage={{
        connected: Boolean(storage),
        title: storage?.spreadsheetTitle,
        spreadsheetUrl: storage
          ? `https://docs.google.com/spreadsheets/d/${storage.spreadsheetId}/edit`
          : undefined,
      }}
      user={{ name: user.name, email: user.email }}
    >
      {children}
    </DashboardShell>
  );
}
