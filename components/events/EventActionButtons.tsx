"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Pencil, Play, Square, RefreshCw, Trophy, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  closerRFQAction,
  closeRoundAction,
  openRoundAction,
} from "@/features/events/actions/event-actions";
import { toast } from "sonner";
import { getEventActions } from "@/features/events/event-rules";
import { EventPageData } from "@/features/events/types/event-page-data";

export function EventActionButtons({ event }: { event: EventPageData }) {
  const [pending, startTransition] = useTransition();

  const acceptedSupplierCount = event.eventSuppliers.filter(
    (s) => s.status === "ACCEPTED",
  ).length;

  const a = getEventActions(event.status, acceptedSupplierCount);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {a.canEdit && (
        <Button variant="outline">
          <Link href={`/events/${event.id}/edit`} className="flex items-center">
            <Pencil className="mr-2 h-4 w-4" /> Edit event
          </Link>
        </Button>
      )}

      {a.showOpenRound && (
        <ConfirmAction
          trigger={
            <>
              <Play className="mr-2 h-4 w-4" /> Open round
            </>
          }
          title="Open this round?"
          description="Suppliers will be able to submit prices. They can still open their link and will see that prices are under review."
          confirmLabel="Open round"
          disabled={pending}
          onConfirm={() => {
            startTransition(async () => {
              const result = await openRoundAction(event.id);

              if (!result.success) {
                toast.error(result.error);
                return;
              }

              toast.success("RFQ round opened successfully");
            });
          }}
        />
      )}

      {a.showCloseRound && (
        <ConfirmAction
          trigger={
            <>
              <Square className="mr-2 h-4 w-4" /> Close round
            </>
          }
          title="Close this round?"
          description="Suppliers will no longer be able to submit prices. They can still open their link and will see that prices are under review."
          confirmLabel="Close round"
          disabled={pending}
          onConfirm={() => {
            startTransition(async () => {
              const result = await closeRoundAction(event.id);

              if (!result.success) {
                toast.error(result.error);
                return;
              }

              toast.success("RFQ round closed successfully");
            });
          }}
        />
      )}

      {a.showRenegotiate && (
        <Button variant="outline">
          <Link
            href={`/events/${event.id}/renegotiate`}
            className="flex items-center"
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Renegotiate
          </Link>
        </Button>
      )}

      {a.showAward && (
        <Button>
          <Link
            href={`/events/${event.id}/award`}
            className="flex items-center"
          >
            <Trophy className="mr-2 h-4 w-4" /> Award supplier
          </Link>
        </Button>
      )}

      {a.showCloseRFQ && (
        <ConfirmAction
          trigger={
            <>
              <Lock className="mr-2 h-4 w-4" /> Close RFQ
            </>
          }
          title="Close this RFQ?"
          description="Suppliers will no longer be able to submit or revise quotations for this RFQ. They can still access their invitation link and view their submitted quotation."
          confirmLabel="Close RFQ"
          disabled={pending}
          onConfirm={() => {
            startTransition(async () => {
              const result = await closerRFQAction(event.id);

              if (!result.success) {
                toast.error(result.error);
                return;
              }

              toast.success("RFQ closed successfully");
            });
          }}
        />
      )}

      {/* {a.showCancel && (
        <ConfirmAction
          variant="destructive"
          trigger={
            <>
              <XCircle className="mr-2 h-4 w-4" /> Cancel RFQ
            </>
          }
          title="Cancel this RFQ?"
          description="This can't be undone once suppliers have been invited."
          confirmLabel="Cancel RFQ"
          disabled={pending}
          onConfirm={() => startTransition(() => cancelEventAction(event.id))}
        />
      )} */}
    </div>
  );
}

function ConfirmAction(props: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "destructive" | "outline";
  disabled?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger>
        <Button variant={props.variant ?? "outline"} disabled={props.disabled}>
          {props.trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Back</AlertDialogCancel>
          <AlertDialogAction onClick={props.onConfirm}>
            {props.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
