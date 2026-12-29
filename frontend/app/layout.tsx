import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import AppShell from "./components/AppShell";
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
  title: "SocialPilot | Social Media Management",
  description: "Manage your social media workflow with SocialPilot.",
};

const themeScript = `
(function () {
  try {
    var savedTheme = localStorage.getItem("socialpilot-theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
  } catch (error) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>

      <body className="min-h-full bg-[#0B0B0B] text-[#F2F0ED]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}