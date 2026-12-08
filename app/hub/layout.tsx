import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conversion Pipeline & Marketing Hub",
  description: "Operator dashboard for cross-app funnels, /go/ routing, leads, and honest copy checks.",
  robots: { index: false, follow: false },
};

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return children;
}
