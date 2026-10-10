import { EmptyState } from "@/components/ui";
export default function NotFound() {
  return <EmptyState title="Page not found" text="The page you're looking for doesn't exist or has moved." action={{ href: "/products", label: "Browse products" }} />;
}
