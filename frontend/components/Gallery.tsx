"use client";
import { useState } from "react";
import { ProductImage } from "./product";

export function Gallery({ images, name }: { images: { url: string; alt: string }[]; name: string }) {
  const [i, setI] = useState(0);
  const cur = images[i];
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <ProductImage src={cur?.url ?? null} alt={cur?.alt || name} />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2" aria-label="Product images">
          {images.map((im, n) => (
            <li key={im.url}><button onClick={() => setI(n)} aria-label={`Show image ${n + 1}`} aria-current={n === i} className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${n === i ? "border-brand" : "border-transparent"}`}><img src={im.url} alt="" loading="lazy" className="h-full w-full object-cover" /></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
