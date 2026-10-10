// Shapes confirmed against backend/src/modules/*. Field names are the API's (snake_case rows, camelCase totals).
export type Role = "customer" | "admin" | "super_admin";
export interface User { id: string; email: string; name: string; role: Role }
export interface Meta { page: number; pageSize: number; total: number; totalPages: number }
export interface Paged<T> { data: T[]; meta: Meta }
export type Condition = "refurbished" | "rebuilt" | "upcycled";

export interface Product {
  id: string; sku: string; slug: string; name: string; description: string; price_cents: number; stock: number;
  condition: Condition; status: "draft" | "active" | "archived"; featured: boolean; source_component: string | null;
  rebuild_story: string | null; specs: Record<string, string>; updated_at: string; category: string | null; category_slug: string | null;
  image_url: string | null; rating_avg: number | null; rating_count: number;
}
export interface Review { id: string; rating: number; body: string; created_at: string; author: string }
export interface ProductDetail extends Product { images: { url: string; alt: string }[]; reviews: Review[]; related: Product[] }
export interface Category { id: string; name: string; slug: string; product_count: number }

export interface CartItem { product_id: string; name: string; slug: string; price_cents: number; stock: number; status: string; quantity: number; image_url: string | null; available: boolean }
export interface Cart { items: CartItem[]; subtotalCents: number; shippingCents: number; totalCents: number }

export interface Address { id: string; full_name: string; phone: string; line1: string; city: string; region: string | null; postal_code: string; notes: string | null; is_default: boolean }
export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export interface OrderRow { id: string; order_number: number; status: OrderStatus; total_cents: number; created_at: string; payment_status: string | null; customer?: string; email?: string }
export interface Payment { provider: string; status: string; amount_cents: number; is_sandbox: boolean; created_at: string }
export interface OrderDetail {
  id: string; order_number: number; status: OrderStatus; subtotal_cents: number; shipping_cents: number; total_cents: number; created_at: string;
  shipping_address: { fullName: string; phone: string; line1: string; city: string; region?: string | null; postalCode: string; notes?: string | null };
  items: { product_id: string | null; name: string; unit_price_cents: number; quantity: number }[]; payments: Payment[];
  customer?: { id: string; name: string; email: string };
}
export interface TicketMessage { is_staff: boolean; body: string; created_at: string }
export interface Ticket { id: string; subject: string; status: "open" | "pending" | "resolved"; created_at: string; updated_at: string; messages: TicketMessage[]; customer?: string; email?: string }
