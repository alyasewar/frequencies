import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const incoming = await headers();
  const host = incoming.get("x-forwarded-host") ?? incoming.get("host") ?? "localhost:3000";
  const protocol = incoming.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = new URL(`${protocol}://${host}`);
  const description = "A pocket radio for long roads and curious ears. Tune into voices, music, and stories from around the world.";

  return {
    metadataBase: origin,
    title: "Frequencies — World Radio",
    description,
    openGraph: {
      title: "Frequencies",
      description,
      type: "website",
      images: [{ url: new URL("/og.png", origin).toString(), width: 1730, height: 909, alt: "Frequencies world radio" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Frequencies",
      description,
      images: [new URL("/og.png", origin).toString()],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
