import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BillForm } from "@/components/BillForm";
import { AuthGate } from "@/components/AuthGate";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchBill } from "@/lib/data";
import { monthLabel } from "@/lib/bill";

export const Route = createFileRoute("/_app/bills/$id/edit")({
  head: () => ({
    meta: [
      { title: "Edit Bill — House Bill Tracker" },
      {
        name: "description",
        content: "Update monthly meter readings and payments for your house bill.",
      },
      { property: "og:title", content: "Edit Bill — House Bill Tracker" },
      {
        property: "og:description",
        content: "Update monthly meter readings and payments for your house bill.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditBill,
});

function EditBill() {
  const { id } = Route.useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["bill", id],
    queryFn: () => fetchBill(id),
  });
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }
  if (error || !data) return <p className="text-destructive">Bill not found.</p>;
  return (
    <AuthGate level="approved">
      <div className="space-y-5 sm:space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-foreground sm:text-[34px]">
            Edit Bill
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {monthLabel(data.bill_year, data.bill_month)}
          </p>
        </div>
        <BillForm key={data.id + data.updated_at} existing={data} />
      </div>
    </AuthGate>
  );
}
