import Link from "next/link";
export default function NotFound() {
  return (
    <div className="shell"><main id="main" className="stack">
      <h1>No encontramos esa pagina</h1>
      <p>Puede que la direccion de la carta haya cambiado o que el link este mal escrito.</p>
      <div className="actions"><Link className="btn primary" href="/">Ir al inicio</Link></div>
    </main></div>
  );
}
