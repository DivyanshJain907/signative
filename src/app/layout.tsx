import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://signative.vercel.app"),
  title: {
    default: "Signative International | Quotation Workspace",
    template: "%s | Signative International",
  },
  description:
    "Create, review, and manage packaging production quotations for Signative International.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Signative International | Quotation Workspace",
    description:
      "Create, review, and manage packaging production quotations for Signative International.",
    images: [{ url: "/logo.png", alt: "Signative Shop logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Signative International | Quotation Workspace",
    description:
      "Create, review, and manage packaging production quotations for Signative International.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
