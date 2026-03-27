import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import MouseGlow from "@/src/utils/MouseGlow";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <MouseGlow />
      <Component {...pageProps} />
      <SpeedInsights />
      <Analytics />
    </>
  );
}
