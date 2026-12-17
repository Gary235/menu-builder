import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { currentRestaurant } from "@/lib/auth";
import { db } from "@/lib/db";
import { ACCEPT, ImageError, MAX_BYTES, MAX_IMAGES, addImageRow, imageCount, processImage, sniff } from "@/lib/images";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await currentRestaurant();
  if (!r) return NextResponse.json({ error: "Tu sesion vencio. Volve a entrar." }, { status: 401 });
  const itemId = Number((await params).id);
  const item = db.prepare("SELECT id FROM items WHERE id=? AND restaurant_id=?").get(itemId, r.id);
  if (!item) return NextResponse.json({ error: "Ese producto ya no existe." }, { status: 404 });
  if (imageCount(itemId) >= MAX_IMAGES) return NextResponse.json({ error: `Maximo ${MAX_IMAGES} imagenes por producto. Elimina una para subir otra.` }, { status: 400 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 200_000) return NextResponse.json({ error: "La imagen pesa mas de 5 MB. Elegi una mas liviana." }, { status: 413 });
  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: "No pudimos leer el archivo." }, { status: 400 }); }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Elegi una imagen." }, { status: 400 });
  if (!ACCEPT.has(file.type)) return NextResponse.json({ error: "Solo se aceptan imagenes JPG, PNG o WebP." }, { status: 400 });
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    if (!sniff(buf)) throw new ImageError("Solo se aceptan imagenes JPG, PNG o WebP validas.");
    const out = await processImage(buf);
    const id = addImageRow(r.id, itemId, out.file, out.width, out.height, String(form.get("alt") ?? ""));
    revalidatePath("/dashboard", "layout"); revalidatePath(`/m/${r.slug}`);
    return NextResponse.json({ ok: true, id, file: out.file });
  } catch (e) {
    if (e instanceof ImageError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("image upload failed", e);
    return NextResponse.json({ error: "No pudimos procesar la imagen. Intenta con otra." }, { status: 500 });
  }
}
