import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageSkeleton from "../../components/PageSkeleton";
import CategoryListing from "../../components/CategoryListing";
import { CatalogSeed } from "../../components/Catalog";
import { categorySeed } from "../../lib/catalog-seeds";
import { getPublicCatalog } from "../../lib/server/catalog";
import JsonLd from "../../components/JsonLd";
import { builtinCategories, type CategoryInfo } from "../../components/catalog-data";
import { categoriesReady } from "../../lib/server/categories";
import { absoluteUrl } from "../../lib/site";

/** Під час збірки — початкові категорії; додані в адмінці збираються при першому відкритті */
export function generateStaticParams() {
  return builtinCategories.map((c) => ({ slug: c.slug }));
}

/** Категорія з бази; прихованої для покупців немає */
async function getCategory(slug: string): Promise<CategoryInfo | null> {
  return (await categoriesReady()).find((c) => c.slug === slug && !c.hidden) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/catalog/[slug]">): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  if (!category) return {};
  const url = `/catalog/${category.slug}`;
  const description = `${category.subtitle ? `${category.subtitle} ` : ""}${category.name} з доставкою по Україні — фільтри за ціною та брендом, відгуки покупців, доставка Новою поштою та Укрпоштою.`;
  return {
    title: category.title,
    description,
    // Сторінки з фільтрами (?brand=…) — дублікати; канонічна — без параметрів
    alternates: { canonical: url },
    openGraph: { url, title: category.title, description, images: [{ url: category.image, alt: category.name }] },
  };
}

export default function CategoryPage({ params }: PageProps<"/catalog/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/catalog/[slug]">, "params">) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { name: "Головна", path: "/" },
            { name: "Каталог", path: "/catalog" },
            { name: category.name, path: `/catalog/${category.slug}` },
          ].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.path) })),
        }}
      />
      <CatalogSeed products={categorySeed(await getPublicCatalog(), category.slug)}>
        <CategoryListing slug={category.slug} />
      </CatalogSeed>
    </>
  );
}
