import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Drawer — a simple whiteboard",
  description:
    "A lightweight infinite whiteboard for quick diagrams: pen, shapes, arrows, text and sticky notes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // The board draws edge to edge; the chrome keeps itself clear of the notch
  // and the home indicator with env(safe-area-inset-*).
  viewportFit: "cover",
  themeColor: "#f7f7f5",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
