import type { Metadata } from "next";
import { notFound } from "next/navigation";
import InfoLayout from "../components/InfoLayout";
import OfferContent, { OFFER_EDITION } from "../components/OfferContent";
import { SELLER, sellerTitle } from "../lib/seller";

export const metadata: Metadata = {
  alternates: { canonical: "/offer" },
  title: "Публічна оферта",
  description: "Договір публічної оферти інтернет-магазину Family Camping: оформлення замовлення, оплата, доставка, повернення, реквізити продавця.",
};

/** Дата поточної редакції — з тексту оферти (OfferContent) */
const UPDATED = OFFER_EDITION;

export default function OfferPage() {
  // Без реквізитів продавця оферта неповна — сторінки поки немає (див. app/lib/seller.ts)
  if (!SELLER) notFound();
  return (
    <InfoLayout
      eyebrow="Юридична інформація"
      icon="shield"
      title="Публічна"
      accent="оферта"
      lead={`Договір купівлі-продажу товарів дистанційним способом між ${sellerTitle(SELLER)} і покупцем. Оформлюючи замовлення, ви погоджуєтесь з цими умовами.`}
      updated={UPDATED}
    >
      <OfferContent seller={SELLER} />
    </InfoLayout>
  );
}
