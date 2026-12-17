"use client";
import { useFormStatus } from "react-dom";
export default function LogoutButton() {
  const { pending } = useFormStatus();
  return <button className="linklike" disabled={pending}>{pending ? "Saliendo..." : "Salir"}</button>;
}
