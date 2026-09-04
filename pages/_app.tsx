import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import MouseGlow from "@/src/utils/MouseGlow";
import { ThemeProvider } from "@/src/context/ThemeContext";
import { LanguageProvider } from "@/src/context/LanguageContext";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <MouseGlow />
        <Component {...pageProps} />
        <SpeedInsights />
        <Analytics />
      </LanguageProvider>
    </ThemeProvider>
  );
}
