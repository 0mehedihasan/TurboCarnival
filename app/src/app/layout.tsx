import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Rooya Road Rally | Rooya Festive 2027",
  description: "Play together, earn points and cross the finish line at Rooya Festive 2027.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${body.variable} ${display.variable}`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
