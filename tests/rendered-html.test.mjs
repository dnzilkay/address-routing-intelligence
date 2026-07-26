import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("renders the address routing case study", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Address Routing Intelligence<\/title>/i);
  assert.match(html, /Bir adres\./);
  assert.match(html, /En yakın hub\./);
  assert.match(html, /Adresler kaydedilmez/);
  assert.match(html, /sentetik bir hub profilidir/);
  assert.match(html, /VERİ MADENCİLİĞİ DERSİ ÖDEVİ/);
  assert.match(html, /VERİ DARALTMA HUNİSİ/);
  assert.match(html, /Neden 20 cluster/);
  assert.match(html, /Model karşılaştırması/);
  assert.match(html, /bölgesel tutarlılığı/);
  assert.match(html, /PUBLIC ÖDEV PAKETİ/);
  assert.match(html, /Çalıştırılabilir notebook/);
  assert.match(html, /örnek mahallesi veri sokagi no 1 izmir/);
  assert.match(html, /YAYIN DEMOSUNDA/);
  assert.match(
    html,
    /Eğitilmiş özel model çalışıyormuş gibi bir iddia yok/,
  );
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|kurye/i);
});
