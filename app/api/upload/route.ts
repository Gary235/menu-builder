import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { currentRestaurant } from "@/lib/auth";
import { DATA_DIR } from "@/lib/db";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(req: Request) {
  if (!(await currentRestaurant())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > 4 * 1024 * 1024) return NextResponse.json({ error: "Maximo 3 MB." }, { status: 413 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Solo JPG, PNG o WebP." }, { status: 400 });
  if (file.size > 3 * 1024 * 1024) return NextResponse.json({ error: "Maximo 3 MB." }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const magic = { jpg: buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])), png: buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), webp: buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP" };
  if (!magic[ext as keyof typeof magic]) return NextResponse.json({ error: "Archivo de imagen invalido." }, { status: 400 });
  const dir = path.join(DATA_DIR, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return NextResponse.json({ url: `/uploads/${name}` });
}
