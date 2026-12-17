import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getRestaurant, type Restaurant } from "./db";

const COOKIE = "mb_session";
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET (>=32 chars) must be set in production");
  return "dev-insecure-secret-change-me";
};
const sign = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("hex");

export async function createSession(restaurantId: number) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  const payload = `${restaurantId}.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

export async function currentRestaurant(): Promise<Restaurant | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split(".");
  const payload = `${id}.${exp}`;
  const good = sig && sig.length === 64 && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(payload)));
  if (!good || Number(exp) < Date.now()) return null;
  return getRestaurant(Number(id)) ?? null;
}

export async function requireRestaurant(): Promise<Restaurant> {
  const r = await currentRestaurant();
  if (!r) redirect("/login");
  return r;
}
