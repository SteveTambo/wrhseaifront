import { useState } from "react";
import { storeEmbedCode, productEmbedCode } from "../../lib/embedCode";
import "./EmbedDemoPage.scss";

const mockStoreFrame = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>
body{margin:0;padding:20px;color:#171717;font:15px Arial,sans-serif}
header{display:flex;align-items:center;gap:14px;margin-bottom:20px}
.logo{display:grid;width:52px;height:52px;place-items:center;border-radius:50%;background:#171717;color:white;font-weight:bold}
h1{margin:0 0 5px;font-size:21px}p{margin:0;color:#555}
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:14px}
article{padding:12px;border:1px solid #ddd;border-radius:12px}
.photo{display:grid;aspect-ratio:1;border-radius:8px;background:radial-gradient(ellipse at 50% 40%,#d7c5ad 0 22%,transparent 23%),linear-gradient(135deg,#eee4d9,#c8b49f)}
.photo.second{background:radial-gradient(circle at 50% 45%,#e1d6c6 0 24%,transparent 25%),linear-gradient(135deg,#ddd0c0,#f1e7db)}
h2{font-size:16px;margin:12px 0 6px}
a{display:inline-block;margin-top:12px;color:#171717;font-weight:bold}
</style>
<header><div class="logo">W</div><div><h1>Sample WRHSE Store</h1><p>Independent pieces, made to be kept.</p></div></header>
<section><article><div class="photo"></div><h2>Everyday Tote</h2><p>18.00 USDC</p><a href="https://www.wrhse.top/product/101" target="_top">View on WRHSE</a></article>
<article><div class="photo second"></div><h2>Studio Cup</h2><p>24.00 USDC</p><a href="https://www.wrhse.top/product/102" target="_top">View on WRHSE</a></article></section>`;

const mockProductFrame = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>
body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:20px;margin:0;padding:20px;color:#171717;font:15px Arial,sans-serif}
.photo{display:grid;min-height:230px;place-items:center;border-radius:12px;background:radial-gradient(ellipse at 50% 40%,#d7c5ad 0 22%,transparent 23%),linear-gradient(135deg,#eee4d9,#c8b49f)}
p{color:#555}.price{color:#171717;font-size:20px;font-weight:bold}
a{display:inline-flex;min-height:44px;align-items:center;margin-top:10px;border-radius:30px;padding:0 18px;background:#171717;color:white;font-weight:bold;text-decoration:none}
@media(max-width:600px){body{grid-template-columns:1fr}}
</style>
<div class="photo"></div><div><p>Sample WRHSE Store</p><h1>Everyday Tote</h1><p class="price">18.00 USDC</p><p>Made for busy days and everything you carry along the way, this everyday tote combines a clean, versatile look with practical room for your essentials. Its spacious main compartment fits a notebook, water bottle, light sweater, and the small items you want close at hand, without feeling bulky when you are on the move. Reinforced stitching and durable handles are designed for regular use, whether you are commuting, running errands, heading to class, or packing for a relaxed weekend. The open-top shape keeps your belongings easy to reach, while the simple silhouette pairs naturally with workwear and casual outfits alike. Keep it by the door for daily trips or fold it into your luggage as a dependable extra bag. Thoughtful, uncomplicated, and ready to go wherever the day takes you.</p><a href="https://www.wrhse.top/product/101" target="_top">Continue on WRHSE to buy</a></div>`;

function Preview({
  title,
  code,
  srcDoc,
  height,
  kind,
}: {
  title: string;
  code: string;
  srcDoc: string;
  height: number;
  kind: "store" | "product";
}) {
  const [copyState, setCopyState] = useState("");
  const copy = () => {
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(code))
      .then(
        () => setCopyState("Copied."),
        () =>
          setCopyState("Copy failed. Select the snippet and copy it manually."),
      );
  };
  return (
    <section
      className={`embedDemoCard embedDemo${kind === "store" ? "Store" : "Product"}Card`}
    >
      <h2>{title}</h2>
      <iframe
        title={`${title} mock preview`}
        height={height}
        sandbox="allow-top-navigation-by-user-activation"
        srcDoc={srcDoc}
      />
      <pre>
        <code>{code}</code>
      </pre>
      <button type="button" onClick={copy}>
        Copy snippet
      </button>
      <span role="status">{copyState}</span>
    </section>
  );
}

export default function EmbedDemoPage() {
  const siteUrl =
    typeof window === "undefined"
      ? "https://www.wrhse.top"
      : window.location.origin;
  return (
    <section className="embedDemo">
      <h1>Merchant embeds — mock preview</h1>
      <p>
        These previews use sample content. In the live flow, merchants verify
        their website in Store Profile, then paste the copied iframe snippet.
        Only that verified website can display the live store or product.
      </p>
      <div className="embedDemoGrid">
        <Preview
          title="Storefront embed"
          code={storeEmbedCode(siteUrl, "sample-store")}
          srcDoc={mockStoreFrame}
          height={720}
          kind="store"
        />
        <Preview
          title="Single-product embed"
          code={productEmbedCode(siteUrl, 101)}
          srcDoc={mockProductFrame}
          height={560}
          kind="product"
        />
      </div>
      <p className="embedDemoNote">
        Buying opens the normal WRHSE product page in the top-level tab; the
        iframe does not handle wallet or checkout state.
      </p>
    </section>
  );
}
