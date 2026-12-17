import Link from "next/link";
import SignupForm from "@/components/SignupForm";
export const metadata = { title: "Crear mi carta" };
export default function Page() {
  return (
    <div className="shell narrow-shell">
      <header className="topbar"><Link href="/" className="brand">Carta Digital</Link><Link href="/login">Ya tengo cuenta</Link></header>
      <main id="main" tabIndex={-1}><h1>Crea tu carta en 3 pasos</h1>
      <SignupForm />
    </main></div>
  );
}
