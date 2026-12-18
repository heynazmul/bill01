import { createFileRoute } from "@tanstack/react-router";
import { BillForm } from "@/components/BillForm";
import { AuthGate } from "@/components/AuthGate";

export const Route = createFileRoute("/_app/bills/new")({
  head: () => ({
    meta: [
      { title: "Add Monthly Bill — House Bill Tracker" },
      {
        name: "description",
        content:
          "Calculate a monthly electricity bill with fixed ৳8,080 rent and generate a receipt.",
      },
      { property: "og:title", content: "Add Monthly Bill — House Bill Tracker" },
      {
        property: "og:description",
        content:
          "Calculate a monthly electricity bill with fixed ৳8,080 rent and generate a receipt.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AuthGate level="approved">
      <div className="space-y-5 sm:space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-foreground sm:text-[34px]">
            Add Monthly Bill
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Enter meter readings and payments to calculate and save the monthly receipt.
          </p>
        </div>
        <BillForm />
      </div>
    </AuthGate>
  ),
});
