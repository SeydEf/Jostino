import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "جستینو | پلتفرم هوشمند ثبت درخواست و تأمین کالا",
    template: "%s | جستینو",
  },
  description:
    "ثبت درخواست تأمین کالا، دریافت و مقایسه پیشنهادهای خرید، پرداخت امن و تحویل مطمئن در جستینو",
  applicationName: "جستینو",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "جستینو",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#2481cc",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        {children}
      </body>
    </html>
  );
}
