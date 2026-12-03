import type { ReactNode } from "react";

export const metadata = {
  title: "Crypto Price Tracker",
  description: "Live cryptocurrency prices streamed from TradingView.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
