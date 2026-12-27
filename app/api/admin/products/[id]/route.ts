import type { NextRequest } from "next/server";
import { withDerived, type Product } from "../../../../components/catalog-data";
import { applyProductInput, validateProduct } from "../../../../lib/admin-product";
import { error, json, requireAdmin } from "../../../../lib/server/auth";
import { ensureCatalog, loadProducts, lockProduct, updateProduct } from "../../../../lib/server/catalog";
import { catalogChanged } from "../../../../lib/server/catalog-publish";
import { categoriesReady } from "../../../../lib/server/categories";
import { sql, tx } from "../../../../lib/server/db";
import { sendMails, type Mail } from "../../../../lib/server/mail";
import { productEvents, snapshot } from "../../../../lib/server/notifications";

/** Опис товару — для редактора (у списку «Товари» описів немає, щоб не тягнути мегабайти) */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/admin/products/[id]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const [row] = await sql("select description from products where id = $1", [id]);
  if (!row) return error("Товар не знайдено", 404);
  return json({ description: row.description ?? "" });
}

/**
 * Видалення товару. Товар, який уже є в замовленнях, видалити не можна
 * (історія замовлень) — його приховують з сайту
 */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/products/[id]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const result = await tx(async (q) => {
    const [ordered] = await q.query("select 1 from order_items where product_id = $1 limit 1", [id]);
    if (ordered) return "ordered" as const;
    const deleted = await q.query("delete from products where id = $1 returning id", [id]);
    return deleted.length ? ("ok" as const) : ("missing" as const);
  });
  if (result === "missing") return error("Товар не знайдено", 404);
  if (result === "ordered") return error("Цей товар є в замовленнях — його не можна видалити, але можна приховати з сайту", 409);
  await catalogChanged();
  return json({ ok: true });
}

const FIXED_PRICE_ERROR = "Ціну задає постачальник (РРЦ) — змінити її вручну не можна";

/**
 * Зміна товару.
 * - повне редагування: усі поля форми (як при створенні);
 * - швидкі дії зі списку: лише { stock }, { price }, { hidden } — без решти полів
 */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/admin/products/[id]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const quickKeys = ["stock", "price", "hidden"];
  const isQuick = Object.keys(body).length > 0 && Object.keys(body).every((k) => quickKeys.includes(k));

  await Promise.all([ensureCatalog(), categoriesReady()]); // категорія може бути додана в адмінці
  const mails: Mail[] = [];
  const result = await tx(async (q) => {
    // Рядок заблоковано до кінця транзакції — паралельне замовлення чекає
    const product = await lockProduct(q, id);
    if (!product) return { notFound: true as const };
    const before = snapshot(product);

    // Повні дані для перевірки: поточний товар + зміни
    const merged = { ...product, oldPrice: product.oldPrice ?? null, capacity: product.capacity ?? null, ...body, id: undefined };
    // Швидка зміна ціни сама прибирає неактуальну стару ціну (див. нижче)
    if (isQuick) merged.oldPrice = null;
    const { data, errors } = validateProduct(merged);
    if (!data) return { errors };
    // Товар постачальника: ціна — його РРЦ (антидемпінгова політика), оновлюється синхронізацією
    if (product.fixedPrice && "price" in body && data.price !== product.price)
      return { errors: { price: FIXED_PRICE_ERROR } };

    if (isQuick) {
      if ("stock" in body) product.stock = data.stock;
      if ("price" in body) {
        product.price = data.price;
        // Нова ціна не менша за стару — знижки більше немає
        if (product.oldPrice && product.oldPrice <= data.price) delete product.oldPrice;
      }
      if ("hidden" in body) {
        if (data.hidden) product.hidden = true;
        else delete product.hidden;
      }
      product.updatedAt = new Date().toISOString();
    } else {
      applyProductInput(product as Partial<Product>, data);
    }
    const updated = withDerived(product);
    await updateProduct(q, updated);
    // Сповіщення: «з'явився в наявності» підписникам, «знижка» — тим, у кого в обраному
    await productEvents(q, updated, before, mails);
    return { ok: true as const };
  });

  if ("notFound" in result) return error("Товар не знайдено", 404);
  if ("errors" in result) return json({ error: "Перевірте поля форми", errors: result.errors }, 400);
  await catalogChanged();
  await sendMails(mails);
  // Товар з рейтингом і продажами — як у списку адмін-панелі
  const [product] = await loadProducts([id], { descriptions: true });
  return json({ product });
}
