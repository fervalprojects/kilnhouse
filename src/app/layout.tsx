import type { Metadata, Viewport } from "next";
import { Preloads } from "@/components/Preloads";
import { ThemeSync } from "@/components/ThemeSync";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kilnhouse | Bengaluru craft beer",
  description: "Six canned craft beers, brewed in Bengaluru.",
};

export const viewport: Viewport = {
  themeColor: "#f2ece1",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables}>
      <head>
        <Preloads />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
