import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { logout } from "@/app/actions";
import LogoutButton from "@/components/LogoutButton";
import Tabs from "@/components/Tabs";

export const dynamic = "force-dynamic";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const r = await requireRestaurant();
  return (
    <div className="shell">
      <header className="topbar">
        <b className="brand">{r.name}</b>
        <nav>
          <a href={`/m/${r.slug}`} target="_blank" rel="noopener" aria-label="Ver carta publica (se abre en otra pestana)">Ver carta</a>
          <form action={logout}><LogoutButton /></form>
        </nav>
      </header>
      <Tabs />
      <main id="main" tabIndex={-1}>{children}</main>
    </div>
  );
}
