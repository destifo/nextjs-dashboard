import { fetchCustomers } from "../../../lib/data.ts";
import Breadcrumbs from "../../../ui/invoices/breadcrumbs.tsx";
import Form from "../../../ui/invoices/create-form.tsx";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Invoice",
};

export default async function Page() {
  const customers = await fetchCustomers();

  return (
    <main>
      <Breadcrumbs
        breadcrumbs={[
          { label: "Invoices", href: "/dashboard/invoices" },
          {
            label: "Create Invoices",
            href: "/dashboard/invoices/create",
            active: true,
          },
        ]}
      />
      <Form customers={customers} />
    </main>
  );
}
