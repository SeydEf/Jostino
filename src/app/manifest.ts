import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "جستینو - پلتفرم هوشمند تأمین کالا",
    short_name: "جستینو",
    description: "ثبت درخواست تأمین کالا، دریافت پیشنهادهای خرید و سفارش آنلاین",
    start_url: "/dashboard",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    background_color: "#f2f4f7",
    theme_color: "#2481cc",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}
