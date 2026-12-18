import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCategoryTree, getProductsByCategory } from "@/lib/data";
import { categoryPath } from "@/lib/category-tree";
import { ProductCard } from "@/components/product/product-card";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);

  const { all, tree } = await getCategoryTree();
  const category = all.find((c) => c.slug === slug);
  if (!category) notFound();

  // পথ (Electronics › মোবাইল এবং ট্যাবলেট › স্মার্ট ফোন) ও সাব-ক্যাটাগরির চিপ
  const path = categoryPath(tree, category.id);
  const children = tree.childrenOf.get(category.id) ?? [];

  const { products, total, pages } = await getProductsByCategory(slug, page);

  // পেজ নম্বর সীমার বাইরে গেলে (পুরোনো/শেয়ার করা লিংক) ভুলভাবে "প্রোডাক্ট নেই"
  // দেখানোর বদলে প্রথম পেজে ফিরিয়ে আনি।
  if (page > pages) redirect(`/categories/${slug}`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <nav className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
        <Link href="/categories" className="hover:text-foreground">
          ক্যাটাগরি
        </Link>
        {path.map((node, i) => (
          <span key={node.id} className="flex items-center gap-1.5">
            <span aria-hidden>/</span>
            {i === path.length - 1 ? (
              <span className="text-foreground">{node.name}</span>
            ) : (
              <Link href={`/categories/${node.slug}`} className="hover:text-foreground">
                {node.name}
              </Link>
            )}
          </span>
        ))}
      </nav>
      <h1 className="mb-1 text-2xl font-bold">{category.name}</h1>

      {children.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {children.map((child) => (
            <Link
              key={child.id}
              href={`/categories/${child.slug}`}
              className="rounded-full border bg-card px-3.5 py-1.5 text-sm text-foreground transition hover:border-primary hover:text-primary"
            >
              {child.name}
            </Link>
          ))}
        </div>
      )}

      {products.length === 0 ? (
        <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">
          এই ক্যাটাগরিতে এখনো কোনো প্রোডাক্ট নেই
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <Pagination className="mt-10">
          <PaginationContent>
            {page > 1 && (
              <PaginationItem>
                <PaginationPrevious href={`/categories/${slug}?page=${page - 1}`} />
              </PaginationItem>
            )}
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <PaginationItem key={p}>
                <PaginationLink
                  href={`/categories/${slug}?page=${p}`}
                  isActive={p === page}
                >
                  {p}
                </PaginationLink>
              </PaginationItem>
            ))}
            {page < pages && (
              <PaginationItem>
                <PaginationNext href={`/categories/${slug}?page=${page + 1}`} />
              </PaginationItem>
            )}
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
