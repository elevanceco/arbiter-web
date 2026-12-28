import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import InvitedSupplierCard from "./supplier-tab/InvitedSupplierCard";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import {
  extendSupplierInvitationExpiry,
  revokeSupplierInvitation,
  sendNewSupplierInvitationLink,
} from "@/features/events/server/manage-supplier-invitation";
import { EventPageData } from "@/features/events/types/event-page-data";

interface SuppliersTabProps {
  event: EventPageData;
}

export function SuppliersTab({ event }: SuppliersTabProps) {
  const suppliers = event.eventSuppliers;
  console.log("suppliers: " + JSON.stringify(suppliers, null, 2));

  if (suppliers.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Building2 className="mb-4 h-10 w-10 text-muted-foreground/50" />

          <h3 className="font-semibold">No suppliers selected</h3>

          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Suppliers added to this event will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  const acceptedCount = suppliers.filter(
    (supplier) => supplier.status === "ACCEPTED",
  ).length;

  const invitedCount = suppliers.filter(
    (supplier) => supplier.invitation !== null,
  ).length;

  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function runInvitationAction(
    action: () => Promise<{ success: boolean; error?: string }>,
    successMessage: string,
  ) {
    startTransition(async () => {
      try {
        const result = await action();

        if (!result.success) {
          toast.error(result.error ?? "The action could not be completed.");
          return;
        }

        toast.success(successMessage);
        router.refresh();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total suppliers</p>
            <p className="mt-2 text-2xl font-semibold">{suppliers.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Invitations created</p>
            <p className="mt-2 text-2xl font-semibold">{invitedCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Accepted invitations
            </p>
            <p className="mt-2 text-2xl font-semibold">{acceptedCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invited suppliers</CardTitle>
          <p className="text-sm text-muted-foreground">
            Manage supplier participation and invitation access.
          </p>
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            {suppliers.map((eventSupplier) => (
              <InvitedSupplierCard
                key={eventSupplier.id}
                eventSupplier={eventSupplier}
                isPending={isPending}
                onSendNewLink={() =>
                  runInvitationAction(
                    () => sendNewSupplierInvitationLink(eventSupplier.id),
                    "A replacement invitation link has been sent.",
                  )
                }
                onExtendExpiry={(expiresAt) =>
                  runInvitationAction(
                    () =>
                      extendSupplierInvitationExpiry(
                        eventSupplier.id,
                        expiresAt,
                      ),
                    "Invitation expiry has been extended.",
                  )
                }
                onRevoke={() =>
                  runInvitationAction(
                    () => revokeSupplierInvitation(eventSupplier.id),
                    "Supplier invitation has been revoked.",
                  )
                }
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
