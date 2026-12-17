import ShopPage, {
  generateMetadata as generateShopMetadata,
} from "@/app/shops/[slug]/page";

export const dynamic = "force-dynamic";

function decodeParam(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function shopSlugFromUsernameParam(value: string) {
  const decoded = decodeParam(value);
  return decoded.startsWith("@") ? decoded : `@${decoded}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return generateShopMetadata({
    params: Promise.resolve({ slug: shopSlugFromUsernameParam(username) }),
  });
}

export default async function UsernameShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { username } = await params;

  return (
    <ShopPage
      params={Promise.resolve({ slug: shopSlugFromUsernameParam(username) })}
      searchParams={searchParams}
    />
  );
}
