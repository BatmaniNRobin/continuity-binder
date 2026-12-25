import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "continuity-binder",
  description: "Client-side encrypted household continuity record with dead-man recovery"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <main className="shell">{children}</main>
      </body>
    </html>
  );
}
