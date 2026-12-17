import { formatPrice } from "@/lib/pricing";
/** Price on a stamped paper tag (tabular figures). */
export default function Odo({ value, sm }: { value: number; sm?: boolean }) {
  return <span className={`pr${sm ? " sm" : ""}`}>{formatPrice(value)}</span>;
}
