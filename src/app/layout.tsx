import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SIGNATIVE | Quotation Management",
    template: "%s | SIGNATIVE",
  },
  description: "Quotation management for SIGNATIVE packaging and printing.",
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
