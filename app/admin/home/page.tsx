import type { Metadata } from "next";
import AdminHome from "../../components/admin/AdminHome";

export const metadata: Metadata = { title: "Головна сторінка" };

export default function Page() {
  return <AdminHome />;
}
