import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchCustomer } from "@/lib/shopify";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Who is signed in, for the header. This used to be read in the root layout, which made every
 * page on the site render on the server for every visit. Asking here instead lets the pages
 * themselves be cached; the header fetches this once per browser session.
 */
export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("customerAccessToken")?.value;

  if (!token) {
    return NextResponse.json({ isLoggedIn: false, userName: null }, { headers: NO_STORE });
  }

  const customer = await fetchCustomer(token).catch(() => null);
  return NextResponse.json(
    { isLoggedIn: true, userName: customer?.firstName || null },
    { headers: NO_STORE }
  );
}
