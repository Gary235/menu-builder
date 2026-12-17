import Link from "next/link";
import { currentRestaurant } from "@/lib/auth";

export default async function Home() {
  const r = await currentRestaurant();
  return (
    <div className="shell">
      <header className="topbar"><b className="brand">Carta Digital</b>
        <nav>{r ? <Link className="btn" href="/dashboard">Mi panel</Link> : <><Link href="/login">Entrar</Link><Link className="btn primary" href="/signup">Crear mi carta</Link></>}</nav>
      </header>
      <main id="main" tabIndex={-1}>
      <section className="hero">
        <p><span className="stamp">Hecho para bodegones</span> <span className="hand">y para todos los demas</span></p>
        <h1>Tu carta online, con QR y PDF, lista en 20 minutos.</h1>
        <p>Elegi una plantilla, cargala con tu logo y colores, actualiza precios de toda la carta en un paso y marca agotados con un toque. Sin apps para tus clientes.</p>
        <div className="actions center"><Link className="btn primary lg" href="/signup">Crear mi carta gratis</Link><Link className="btn lg" href="/m/don-esteban">Ver demo</Link></div>
      </section>
      <section className="features">
        <div className="card"><h3>Aumentos en un clic</h3><p>&ldquo;+8% en todas las bebidas&rdquo; con vista previa y redondeo. Ideal con inflacion.</p></div>
        <div className="card"><h3>Agotado en un toque</h3><p>Se actualiza al instante en la carta publica de tus clientes.</p></div>
        <div className="card"><h3>QR y PDF</h3><p>Descarga el QR en PNG o SVG y un PDF listo para imprimir.</p></div>
      </section>
      </main>
    </div>
  );
}
