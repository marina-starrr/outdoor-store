import type { Metadata } from "next";
import JsonLd from "./components/JsonLd";
import Storefront from "./components/Storefront";
import { CatalogSeed } from "./components/Catalog";
import { homeSeed } from "./lib/catalog-seeds";
import { getPublicCatalog } from "./lib/server/catalog";
import { getHomeHeroImage } from "./lib/server/site-settings";
import { contacts, socialLinks } from "./components/data";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "./lib/site";

export const metadata: Metadata = {
  // Шаблон «%s — Family Camping» з layout на головну не діє — задаємо повністю
  // Google показує ~60 знаків: «магазин» і «спорядження» мають уміститись
  title: { absolute: `${SITE_NAME} — магазин туристичного спорядження` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

export default async function Home() {
  const [catalog, heroImage] = await Promise.all([getPublicCatalog(), getHomeHeroImage()]);
  const seed = homeSeed(catalog);
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "OnlineStore",
            name: SITE_NAME,
            url: SITE_URL,
            // Логотип для Google — знак магазину, а не фото
            logo: absoluteUrl("/family-icon.png"),
            image: absoluteUrl("/family-camping-autumn-og.jpg"),
            description: SITE_DESCRIPTION,
            email: contacts.email,
            telephone: contacts.phoneIntl,
            areaServed: "UA",
            // Сторінки магазину в соцмережах — Google пов'язує їх із сайтом
            sameAs: socialLinks.map((s) => s.href),
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            url: SITE_URL,
            inLanguage: "uk",
            // Пошук по сайту прямо з результатів Google
            potentialAction: {
              "@type": "SearchAction",
              target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/catalog?q={search_term_string}` },
              "query-input": "required name=search_term_string",
            },
          },
        ]}
      />
      <CatalogSeed products={seed}>
        <Storefront heroImage={heroImage} />
      </CatalogSeed>
    </>
  );
}
