"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";

type Kind = "ok" | "err";
type T = { id: number; msg: string; kind: Kind };
const Ctx = createContext<(msg: string, kind?: Kind) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const n = useRef(0);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((msg: string, kind: Kind = "ok") => {
    const id = ++n.current;
    setItems((l) => [...l.slice(-3), { id, msg, kind }]);
    setTimeout(() => dismiss(id), kind === "err" ? 9000 : 5000);
  }, [dismiss]);
  return (
    <Ctx.Provider value={push}>
      {children}
      {/* Two live regions: polite for confirmations, assertive for errors. Always mounted so screen readers announce changes. */}
      <div className="toasts" aria-label="Avisos">
        <div role="status" aria-live="polite" aria-atomic="false">
          {items.filter((t) => t.kind === "ok").map((t) => (
            <p key={t.id} className="toast ok"><span>{t.msg}</span><button type="button" aria-label="Cerrar aviso" onClick={() => dismiss(t.id)}>&times;</button></p>
          ))}
        </div>
        <div role="alert" aria-live="assertive" aria-atomic="false">
          {items.filter((t) => t.kind === "err").map((t) => (
            <p key={t.id} className="toast err"><span>{t.msg}</span><button type="button" aria-label="Cerrar aviso" onClick={() => dismiss(t.id)}>&times;</button></p>
          ))}
        </div>
      </div>
    </Ctx.Provider>
  );
}
