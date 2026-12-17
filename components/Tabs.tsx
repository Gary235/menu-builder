"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/dashboard", "Carta"], ["/dashboard/prices", "Precios"], ["/dashboard/history", "Historial"], ["/dashboard/design", "Diseno"], ["/dashboard/share", "QR y PDF"]];
export default function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Secciones del panel">
      {TABS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
