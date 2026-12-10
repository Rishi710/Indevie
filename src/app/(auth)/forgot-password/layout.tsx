import type { Metadata } from "next";

// Sign-in pages have nothing for search engines to show.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthPageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
