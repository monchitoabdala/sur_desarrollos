import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type React from "react";
import { AppShell } from "@/components/AppShell";
import { SurDataProvider } from "@/context/SurDataContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Sur Desarrollos | Pool de Rentas",
  description:
    "Plataforma de administracion del Pool de Rentas RDLS 1 en Rincon de los Sauces, Neuquen.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-AR"
      className="light"
      style={{ colorScheme: "light" }}
      suppressHydrationWarning
    >
      <body
        className={`${inter.variable} ${plusJakartaSans.variable} bg-[#f9fafb] text-[#101828] antialiased`}
      >
        <SurDataProvider>
          <AppShell>{children}</AppShell>
        </SurDataProvider>
      </body>
    </html>
  );
}
