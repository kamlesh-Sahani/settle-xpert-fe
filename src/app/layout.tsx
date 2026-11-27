import type { Metadata } from "next";
import "./globals.css";
import AntdProviders from "@/common/utils/AntdProviders";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import MainLayout from "./MainLayout";

import { Plus_Jakarta_Sans, Inter, IBM_Plex_Sans, DM_Sans } from "next/font/google";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-dm-sans",
});


import { APP_CONFIG } from "@/config/app.config";

export const metadata: Metadata = {
  title: {
    template: `${APP_CONFIG.name} | %s`,
    default: `${APP_CONFIG.name} | Employee`,
  },
  description: `${APP_CONFIG.name} - ${APP_CONFIG.description}`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${inter.variable} ${ibmPlexSans.variable} ${dmSans.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-background text-text-primary min-h-screen"
      >
        <AntdRegistry>
          <AntdProviders>
            <MainLayout>{children}</MainLayout>
          </AntdProviders>
        </AntdRegistry>
      </body>
    </html>
  );
}
