"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface RevokeInvitationDialogProps {
  onRevoke: () => Promise<void> | void;
  isPending?: boolean;
  supplierName?: string;
}

export default function RevokeInvitationDialog({
  onRevoke,
  isPending = false,
  supplierName,
}: RevokeInvitationDialogProps) {
  const [open, setOpen] = useState(false);

  const handleConfirm = async () => {
    await onRevoke();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="destructive">
            <Ban className="mr-2 h-4 w-4" />
            Revoke invitation
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Revoke {supplierName ? `${supplierName}’s` : ""} invitation?
          </DialogTitle>
          <DialogDescription>
            This supplier will no longer be able to access this RFQ through the
            invitation. Any related supplier sessions will also be revoked.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>

          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending ? "Revoking..." : "Revoke invitation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
