import Link from "next/link";
import LoginForm from "@/components/AuthForm";
export const metadata = { title: "Entrar" };
export default function Page() {
  return (
    <div className="shell narrow-shell">
      <header className="topbar"><Link href="/" className="brand">Carta Digital</Link><Link href="/signup">Crear cuenta</Link></header>
      <main id="main" tabIndex={-1}><h1>Entrar</h1>
      <LoginForm />
    </main></div>
  );
}
