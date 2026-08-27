import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://keuangan.qurne.com"),
  applicationName: "Arus",
  title: {
    default: "Arus — Keuangan Pribadi dengan Google Sheets",
    template: "%s | Arus",
  },
  description:
    "Arus membantu Anda mencatat transaksi, mengatur anggaran, dan memantau arus keuangan langsung di Google Sheets milik Anda.",
  keywords: [
    "Arus",
    "keuangan pribadi",
    "catatan keuangan",
    "anggaran bulanan",
    "Google Sheets",
    "finance tracker Indonesia",
  ],
  authors: [{ name: "Arus" }],
  creator: "Arus",
  category: "finance",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Arus",
    title: "Arus — Keuangan Pribadi dengan Google Sheets",
    description:
      "Catat transaksi, atur anggaran, dan pantau arus keuangan di Google Sheets milik Anda.",
    url: "/",
    images: [
      {
        url: "/logo/Arus.png?v=20260827-2",
        width: 1254,
        height: 1254,
        alt: "Logo Arus",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Arus — Keuangan Pribadi dengan Google Sheets",
    description:
      "Catat transaksi, atur anggaran, dan pantau arus keuangan di Google Sheets milik Anda.",
    images: ["/logo/Arus.png?v=20260827-2"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/logo/Arus.png?v=20260827-2",
    apple: "/logo/Arus.png?v=20260827-2",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
