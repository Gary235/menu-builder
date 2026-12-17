import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "@/lib/db";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const OK = /^(?:[a-f0-9]{24}\.(?:jpg|png|webp)|[a-f0-9]{24}-(?:240|800)\.webp|[a-f0-9]{24}-pdf\.jpg)$/;

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!OK.test(name)) return new Response("Not found", { status: 404 });
  const file = path.join(DATA_DIR, "uploads", name);
  if (!fs.existsSync(file)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(file)), {
    headers: { "Content-Type": MIME[name.split(".").pop()!], "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
