import type { Metadata } from "next";
import AdminPromo from "../../components/admin/AdminPromo";

export const metadata: Metadata = { title: "Смужка й акції" };

export default function Page() {
  return <AdminPromo />;
}
