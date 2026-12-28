import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { readSession } from "@/auth/session";
import {
  DEFAULT_THEME_PREFERENCE,
  getThemeColorScheme,
  type ThemePreference,
} from "@/domain/themes";
import { getSessionUser } from "@/server/profile";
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
  title: "Homeschool Town",
  description: "Grade and review homeschool assignments",
};

async function resolveCurrentUserTheme(): Promise<ThemePreference> {
  try {
    const session = await readSession();
    if (!session) return DEFAULT_THEME_PREFERENCE;
    const user = await getSessionUser(session.userId);
    return user?.themePreference ?? DEFAULT_THEME_PREFERENCE;
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = await resolveCurrentUserTheme();
  const themeScheme = getThemeColorScheme(theme);

  return (
    <html lang="en" data-theme={theme} data-theme-scheme={themeScheme}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Script id="ht-sw-register" strategy="afterInteractive">
          {`if ("serviceWorker" in navigator) { navigator.serviceWorker.register("/sw.js").catch(() => {}); }`}
        </Script>
      </body>
    </html>
  );
}
