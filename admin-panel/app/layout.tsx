import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = { title: { default: "SecondLife Admin", template: "%s | SecondLife Admin" }, robots: { index: false, follow: false } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="font-sans"><ToastProvider>{children}</ToastProvider></body></html>;
}
