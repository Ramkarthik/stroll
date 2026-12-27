import { useState } from "react";
import { bannerPattern, radiance, readCampaign } from "./store/campaign";
import type { Storefront } from "./store/catalog";

export default function CampaignStudio({ store }: { store: Storefront }) {
  const preset = readCampaign(new URLSearchParams(location.search)) ?? radiance;
  const [selection, setSelection] = useState(preset.ids);
  const products = store.products;
  const chosen = products.filter((p) => selection.includes(p.id));
  const overflow = chosen.length > 10;
  return (
    <main className="studio">
      <form method="get">
        <a href="?store=interlude">← {store.name}</a>
        <h1>Campaign studio</h1>
        <p>
          Choose up to 10 products for the Featured table. The rest of the store
          keeps its regular assortment. Open the campaign and share its URL with
          shoppers.
        </p>
        <input type="hidden" name="campaign" value="custom" />
        <label>
          Campaign name
          <input
            required
            maxLength={60}
            pattern=".*\S.*"
            name="title"
            defaultValue={preset.title}
          />
        </label>
        <label>
          Banner image (optional)
          <input
            name="banner"
            placeholder="/banner.jpg"
            defaultValue={preset.banner}
            pattern={bannerPattern.source}
            title="Use a local asset path or Shopify CDN image"
          />
        </label>
        <small>
          Use a wide image (19 × 6) from this site or the Shopify CDN. Leave
          blank to skip the banner.
        </small>
        <div className="swatches">
          <label>
            Store color
            <input type="color" name="accent" defaultValue={preset.accent} />
          </label>
          <label>
            Trim
            <input type="color" name="trim" defaultValue={preset.trim} />
          </label>
        </div>
        <h2>Featured table · {chosen.length} of 10</h2>
        <div className="kit-grid">
          {products.map((p) => (
            <label key={p.id}>
              <input
                name="item"
                type="checkbox"
                value={p.id}
                checked={selection.includes(p.id)}
                onChange={(e) =>
                  setSelection(
                    e.target.checked
                      ? [...selection, p.id]
                      : selection.filter((id) => id !== p.id),
                  )
                }
              />
              {p.image && <img src={p.image} alt="" />}
              <span>
                {p.name}
                <small>
                  {p.category} · {store.currencySymbol ?? "$"}
                  {p.price}
                </small>
              </span>
            </label>
          ))}
        </div>
        {overflow && <p>Select up to 10 products for the Featured table.</p>}
        <button className="primary" disabled={!chosen.length || !!overflow}>
          Open campaign
        </button>
      </form>
    </main>
  );
}
