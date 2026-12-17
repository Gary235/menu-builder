"use client";
import { useRef } from "react";

/** Item name as a button that opens a native <dialog> sheet (focus trap, Esc and backdrop-click close come from the platform). */
export default function ItemSheet({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="m-name m-open" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        {label}<span className="sr"> (ver detalle)</span><span className="m-more" aria-hidden="true">i</span>
      </button>
      <dialog ref={ref} className="m-sheet" aria-label={label} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="m-sheet-in">
          {children}
          <form method="dialog"><button className="m-close" autoFocus>Cerrar</button></form>
        </div>
      </dialog>
    </>
  );
}
