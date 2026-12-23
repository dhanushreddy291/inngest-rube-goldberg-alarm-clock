import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";
import "./scene.css";

const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-normal.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});

const jetbrains = localFont({
  src: [
    { path: "./fonts/jetbrains-mono-normal.woff2", weight: "100 800", style: "normal" },
    { path: "./fonts/jetbrains-mono-italic.woff2", weight: "100 800", style: "italic" },
  ],
  variable: "--font-jetbrains",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

const instrument = localFont({
  src: [
    { path: "./fonts/instrument-serif-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

export const metadata: Metadata = {
  title: "Wake-O-Matic · one sleeper, twelve Inngest primitives",
  description:
    "A gloriously overengineered alarm clock. Press SNOOZE and 5 durable Inngest functions using all 12 workflow primitives will wake the apartment, brew espresso and challenge you with a surprise math problem.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jetbrains.variable} ${instrument.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
