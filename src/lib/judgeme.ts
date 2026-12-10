/**
 * Server-side Judge.me access. Used only by the /api/reviews routes.
 *
 * Design (keeps Vercel usage and Judge.me calls small and independent of how
 * many products or visitors we have):
 *
 *  - ONE shared copy of the shop's published reviews lives in Next's data cache,
 *    tagged `judgeme-reviews`. Every route reads from it, so Judge.me is called
 *    a handful of times per hour at most, not once per product per visitor.
 *  - It's refreshed (a) immediately when Judge.me calls our webhook
 *    (/api/webhooks/judgeme) after a review is created/changed, and (b) by a
 *    safety-net expiry every 30 minutes in case a webhook is ever missed.
 *  - Only the fields the storefront needs are returned. Judge.me's raw records
 *    include reviewers' email, phone and IP, which must never reach the browser.
 */

import { unstable_cache } from "next/cache";

export const JUDGEME_REVIEWS_TAG = "judgeme-reviews";

/** Safety-net expiry for the shared copy; webhooks refresh it sooner. */
const DATA_CACHE_SECONDS = 30 * 60;
const PER_PAGE = 100;
const MAX_PAGES = 20; // 2,000 reviews; raise (or move to per-product queries) beyond that
const PAGES_AT_A_TIME = 4;

/**
 * Vercel's CDN keeps each API response for a few minutes so repeat page views
 * don't run a function at all. `max-age=0` stops browsers keeping their own copy.
 */
export const REVIEWS_CDN_CACHE_CONTROL = "public, max-age=0, s-maxage=300, stale-while-revalidate=60";

/** The only review fields that are safe to send to visitors. */
export interface PublicReview {
  id: number;
  title: string | null;
  body: string;
  rating: number;
  created_at: string;
  reviewer: { name: string };
  /** Published review photos: a small thumbnail and a large version for viewing. */
  pictures: { thumb: string; full: string }[];
}

export interface PublicReviewEntry {
  /** Shopify product ID (numeric) the review belongs to. */
  productId: string;
  review: PublicReview;
}

export interface RatingSummary {
  averageRating: number;
  total: number;
}

/** A review a shopper could actually see on Judge.me: approved, published, not hidden. */
function isPublicReview(r: any): boolean {
  return !r.hidden && r.published !== false && r.curated === "ok";
}

/**
 * Older reviews were saved with the reviewer's location and age appended to the
 * text: a blank line, a "---" line, then "Location: ..." and "Age: ..." lines.
 * We no longer collect or show either, so remove that trailing block. Only a
 * final "---" section made up entirely of Location/Age lines is removed; the
 * review text itself is never touched.
 */
export function stripReviewerMeta(body: string): string {
  const lines = body.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/^\s*-{3,}\s*$/.test(lines[i])) {
      const tail = lines.slice(i + 1).filter((l) => l.trim() !== "");
      if (tail.length > 0 && tail.every((l) => /\b(location|age)\s*:/i.test(l))) {
        return lines.slice(0, i).join("\n").trim();
      }
      break; // a "---" that isn't our metadata block: leave the text as it is
    }
  }
  return body.trim();
}

function toPublicPictures(r: any): PublicReview["pictures"] {
  if (!Array.isArray(r.pictures)) return [];
  return r.pictures
    .filter((p: any) => p && !p.hidden && p.urls)
    .map((p: any) => ({
      thumb: p.urls.compact || p.urls.small || p.urls.original,
      full: p.urls.huge || p.urls.original || p.urls.compact,
    }))
    .filter((p: { thumb?: string; full?: string }) => p.thumb && p.full);
}

function toPublicEntry(r: any): PublicReviewEntry {
  return {
    productId: String(r.product_external_id),
    review: {
      id: r.id,
      title: r.title ?? null,
      body: stripReviewerMeta(r.body ?? ""),
      rating: Number(r.rating) || 0,
      created_at: r.created_at,
      reviewer: { name: r.reviewer?.name ?? "" },
      pictures: toPublicPictures(r),
    },
  };
}

/** One page of Judge.me reviews. Throws if Judge.me can't be reached. */
async function fetchReviewsPage(domain: string, token: string, page: number): Promise<any[]> {
  const res = await fetch(
    `https://judge.me/api/v1/reviews?shop_domain=${domain}&api_token=${token}&per_page=${PER_PAGE}&page=${page}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(`Judge.me responded ${res.status}`);
  const data = await res.json();
  return data.reviews || [];
}

/**
 * Reads every page from Judge.me in one go, so the result is a single consistent snapshot.
 * Pages are requested a few at a time rather than one after another, which cuts a rebuild of the
 * cache from several seconds to roughly one round trip.
 */
async function fetchAllPublicReviews(): Promise<PublicReviewEntry[]> {
  const domain = process.env.JUDGE_ME_SHOP_DOMAIN || process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token = process.env.JUDGE_ME_PRIVATE_TOKEN;
  if (!domain || !token) {
    throw new Error("Missing Judge.me credentials in environment variables.");
  }

  const entries: PublicReviewEntry[] = [];
  for (let first = 1; first <= MAX_PAGES; first += PAGES_AT_A_TIME) {
    const count = Math.min(PAGES_AT_A_TIME, MAX_PAGES - first + 1);
    const batch = await Promise.all(
      Array.from({ length: count }, (_, i) => fetchReviewsPage(domain, token, first + i))
    );

    let reachedEnd = false;
    for (const reviews of batch) {
      for (const r of reviews) {
        if (isPublicReview(r)) entries.push(toPublicEntry(r));
      }
      if (reviews.length < PER_PAGE) reachedEnd = true;
    }
    if (reachedEnd) break;
  }
  return entries;
}

/**
 * All published reviews for the shop, from the shared cached copy. Throws if Judge.me is unreachable.
 *
 * The whole list is cached as ONE entry. Caching each page separately let pages fall out of
 * step: Judge.me lists newest first, so new reviews push older ones onto the next page, and
 * pages saved at different times then dropped or repeated reviews.
 */
export const getPublicReviews = unstable_cache(fetchAllPublicReviews, ["judgeme-public-reviews"], {
  revalidate: DATA_CACHE_SECONDS,
  tags: [JUDGEME_REVIEWS_TAG],
});

export function statsFor(reviews: PublicReview[]): RatingSummary {
  const total = reviews.length;
  if (total === 0) return { averageRating: 0, total: 0 };
  return {
    averageRating: reviews.reduce((sum, r) => sum + r.rating, 0) / total,
    total,
  };
}

/** Rating summary per Shopify product ID, for every product that has reviews. */
export function summarizeByProduct(entries: PublicReviewEntry[]): Record<string, RatingSummary> {
  const grouped = new Map<string, PublicReview[]>();
  for (const { productId, review } of entries) {
    const list = grouped.get(productId);
    if (list) list.push(review);
    else grouped.set(productId, [review]);
  }
  const summary: Record<string, RatingSummary> = {};
  for (const [productId, reviews] of grouped) summary[productId] = statsFor(reviews);
  return summary;
}
