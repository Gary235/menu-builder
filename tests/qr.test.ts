import test from "node:test";
import assert from "node:assert/strict";
import { renderQrSvg } from "../lib/qrrender.ts";
import { decodeQr, qrPng } from "../lib/qrverify.ts";
import { normalizeQr, qrRisks, DEFAULT_QR, QR_ICONS, type QrStyle } from "../lib/qrstyle.ts";

const URL_ = "https://ejemplo.trycloudflare.com/m/don-esteban";

test("every dot/corner/frame/icon combination decodes back to the menu URL", async () => {
  const combos: Partial<QrStyle>[] = [];
  for (const dots of ["square", "rounded", "dots"] as const)
    for (const corners of ["square", "rounded", "circle"] as const)
      for (const frame of ["none", "box", "banner"] as const)
        combos.push({ dots, corners, frame, caption: "Escanea el menu", fg: "#1a1714", bg: "#fff8e8", icon: "none" });
  for (const ic of QR_ICONS) for (const iconSize of ["s", "m"] as const)
    combos.push({ icon: ic.id, iconSize, dots: "square", corners: "rounded", frame: "box", fg: "#1f4d36", bg: "#ffffff" });
  // moderately risky ones that must still decode
  combos.push({ icon: "pizza", iconSize: "s", dots: "rounded", corners: "circle", frame: "banner", fg: "#c8321e", bg: "#fffaf0" });
  for (const c of combos) {
    const svg = renderQrSvg(URL_, c);
    assert.equal(await decodeQr(svg), URL_, `failed: ${JSON.stringify(c)}`);
  }
});

test("logo in the centre decodes", async () => {
  const png = await qrPng(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#c8321e"/></svg>`, 64);
  const uri = "data:image/png;base64," + png.toString("base64");
  const svg = renderQrSvg(URL_, { icon: "logo", iconSize: "s", frame: "box" }, { logoDataUri: uri });
  assert.ok(svg.includes("<image"));
  assert.equal(await decodeQr(svg), URL_);
});

test("low-contrast combinations are flagged as risky", () => {
  const bad = qrRisks(normalizeQr({ fg: "#cccccc", bg: "#ffffff" }), false);
  assert.ok(bad.some((r) => r.level === "bad"));
  assert.deepEqual(qrRisks(DEFAULT_QR, false), []);
  assert.ok(qrRisks(normalizeQr({ icon: "logo" }), false).some((r) => r.level === "bad"));
  assert.ok(qrRisks(normalizeQr({ fg: "#ffffff", bg: "#000000" }), false).some((r) => /invertido/.test(r.text)));
});

test("a very low-contrast code that our checker flags also fails or is flagged", async () => {
  const s = normalizeQr({ fg: "#e8e8e8", bg: "#ffffff" });
  assert.ok(qrRisks(s, false).some((r) => r.level === "bad"));
});

test("normalizeQr sanitises hostile input", () => {
  const n = normalizeQr({ fg: "red", caption: "<script>x</script>".repeat(5), frame: "evil" as never });
  assert.equal(n.fg, "#000000"); assert.equal(n.frame, "none"); assert.ok(!/[<>]/.test(n.caption)); assert.ok(n.caption.length <= 28);
});
