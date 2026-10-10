import { Cpu } from "lucide-react";
export function ProductImage({ src, alt }: { src: string | null; alt: string }) {
  return src ? <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-slate-400" role="img" aria-label="No image"><Cpu className="h-5 w-5" aria-hidden /></div>;
}
