// The API stores money as integer cents with no currency field; the store displays USD.
export const formatCents = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100);
export const formatDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(iso));
export const formatDateTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
export const CONDITION_LABEL = { refurbished: "Refurbished", rebuilt: "Rebuilt", upcycled: "Upcycled" } as const;
export const CONDITION_HELP = {
  refurbished: "Restored to working order.",
  rebuilt: "Disassembled and rebuilt with replacement parts.",
  upcycled: "Made into something new from reclaimed components.",
} as const;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
