import type { Metadata } from "next";
import { fetchProduct, fetchProducts, fetchRecommendedProducts, getStockInfo } from "@/lib/shopify";
import { notFound } from "next/navigation";
import ProductPageClient from "@/app/products/[handle]/ProductPageClient";
import ProductGridSection from "@/app/components/ProductGridSection";

// Product pages are built once and refreshed in the background, instead of being rendered for every visit.
export const revalidate = 60;

type PageProps = { params: Promise<{ handle: string }> };

// Pre-build the catalogue; a product added later is built on its first visit (dynamicParams stays on).
export async function generateStaticParams() {
  try {
    const products = await fetchProducts(100);
    return products.map((product) => ({ handle: product.handle }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await fetchProduct(handle);
  if (!product) return { title: "Product not found | Indevie Beauty" };

  const description = (product.description || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const image = product.images?.nodes?.[0];

  return {
    title: `${product.title} | Indevie Beauty`,
    description: description || undefined,
    alternates: { canonical: `/products/${product.handle}` },
    openGraph: {
      title: product.title,
      description: description || undefined,
      url: `/products/${product.handle}`,
      images: image ? [{ url: image.url, alt: image.altText || product.title }] : [],
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { handle } = await params;
  const product = await fetchProduct(handle);

  if (!product) {
    return notFound();
  }

  const relatedProducts = await fetchRecommendedProducts(product.id);

  // Product structured data for Google, built only from real store data.
  const variant = product.variants?.nodes?.[0];
  const jsonLd = variant?.price
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description: (product.description || "").replace(/\s+/g, " ").trim() || undefined,
        image: (product.images?.nodes || []).map((image) => image.url),
        brand: { "@type": "Brand", name: product.vendor || "Indevie Beauty" },
        offers: {
          "@type": "Offer",
          url: `https://www.indevie.com/products/${product.handle}`,
          priceCurrency: variant.price.currencyCode,
          price: variant.price.amount,
          availability: getStockInfo(variant).isOutOfStock
            ? "https://schema.org/OutOfStock"
            : "https://schema.org/InStock",
        },
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <ProductPageClient
        product={product}
        relatedProducts={relatedProducts}
        productGridSection={<ProductGridSection />}
      />
    </>
  );
}
