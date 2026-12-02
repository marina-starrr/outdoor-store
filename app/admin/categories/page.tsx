import type { Metadata } from "next";
import AdminCategories from "../../components/admin/AdminCategories";

export const metadata: Metadata = { title: "Категорії" };

export default function Page() {
  return <AdminCategories />;
}
