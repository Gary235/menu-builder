import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: { default: "Carta Digital - menu online, QR y PDF en minutos", template: "%s" },
  description: "Crea la carta digital de tu restaurante: QR, PDF para imprimir, precios al dia y agotados en un toque.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6efe0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="es-AR"><body><a className="skip" href="#main">Saltar al contenido</a><ToastProvider>{children}</ToastProvider></body></html>;
}
