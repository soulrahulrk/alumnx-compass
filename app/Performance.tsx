"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

export default function Performance() {
  return (
    <SpeedInsights
      beforeSend={(event) => {
        // All conversations share the home page. Never report query strings,
        // fragments or arbitrary paths a visitor might paste into a link.
        const url = new URL(event.url, window.location.origin);
        if (url.pathname !== "/") return null;
        return { ...event, url: window.location.origin + "/", route: "/" };
      }}
    />
  );
}
