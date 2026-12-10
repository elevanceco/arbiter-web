"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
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
import { DateTimePicker } from "@/components/ui/DateTimePicker";

interface ExtendExpiryDialogProps {
  defaultExpiry?: Date;
  onSave: (expiresAt: Date) => Promise<void> | void;
  isPending?: boolean;
}

export default function ExtendExpiryDialog({
  defaultExpiry,
  onSave,
  isPending = false,
}: ExtendExpiryDialogProps) {
  const [open, setOpen] = useState(false);
  const [expiryDate, setExpiryDate] = useState<Date | undefined>(defaultExpiry);

  const handleSave = async () => {
    if (!expiryDate) {
      toast.error("Please select an expiry date and time.");
      return;
    }

    await onSave(expiryDate);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline">
            <CalendarClock className="mr-2 h-4 w-4" />
            Extend expiry
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Extend invitation expiry</DialogTitle>
          <DialogDescription>
            Choose when this supplier’s invitation link should expire. This does
            not change the RFQ submission deadline.
          </DialogDescription>
        </DialogHeader>

        <DateTimePicker
          id="invitation-expiry"
          label="New expiry date and time"
          value={expiryDate}
          onChange={setExpiryDate}
          disabled={isPending}
          placeholder="Select expiry date and time"
        />

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>

          <Button onClick={handleSave} disabled={isPending || !expiryDate}>
            {isPending ? "Saving..." : "Save expiry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
