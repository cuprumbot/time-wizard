import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Time Wizard Card Search",
  description: "Check Yu-Gi-Oh! card legality in Goat, Edison, and HAT formats.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
