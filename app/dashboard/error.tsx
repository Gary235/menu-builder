"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shell"><main id="main" className="stack" role="alert">
      <h1>Algo salio mal</h1>
      <p>No pudimos cargar esta pagina. Revisa tu conexion e intenta de nuevo; tus datos guardados no se perdieron.</p>
      <div className="actions"><button className="btn primary" onClick={reset}>Reintentar</button><a className="btn" href="/">Ir al inicio</a></div>
    </main></div>
  );
}
