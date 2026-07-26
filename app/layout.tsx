import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://address-routing.dnzilkay.com"),
  title: "Address Routing Intelligence",
  description:
    "Veri Madenciliği dersi kapsamında hazırlanan adres normalizasyonu, coğrafi kümeleme ve konum zekâsı çalışmasının etkileşimli sunumu.",
  icons: {
    icon: [
      {
        url: "/address-routing-icon.svg",
        type: "image/svg+xml",
      },
    ],
    shortcut: "/address-routing-icon.svg",
  },
  openGraph: {
    title: "Address Routing Intelligence",
    description:
      "Adres normalizasyonu, coğrafi kümeleme ve mesafe ağırlıklı KNN akışını anlatan etkileşimli ders ödevi.",
    url: "https://address-routing.dnzilkay.com",
    siteName: "Address Routing Intelligence",
    locale: "tr_TR",
    type: "website",
    images: [
      {
        url: "/address-routing-intelligence-cover.jpg",
        width: 1586,
        height: 992,
        alt: "Adres metinlerini coğrafi kümelere dönüştüren veri madenciliği görselleştirmesi",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Address Routing Intelligence",
    description:
      "Adres normalizasyonu, coğrafi kümeleme ve KNN akışını anlatan etkileşimli Veri Madenciliği dersi ödevi.",
    images: ["/address-routing-intelligence-cover.jpg"],
  },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f2f0e9",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
