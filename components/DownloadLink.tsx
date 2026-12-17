"use client";
import { useToast } from "./Toast";
export default function DownloadLink({ href, children, className, what }: { href: string; children: React.ReactNode; className?: string; what: string }) {
  const toast = useToast();
  return <a className={className} href={href} download onClick={() => toast(`Descargando ${what}...`)}>{children}</a>;
}
