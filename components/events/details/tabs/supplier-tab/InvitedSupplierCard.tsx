"use client";

import { Building2, Clock, Mail, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EventPageData } from "@/features/events/types/event-page-data";
import ExtendExpiryDialog from "./ExtendExpiryDialog";
import RevokeInvitationDialog from "./RevokeInvitationDialog";

type EventSupplierCardData = EventPageData["eventSuppliers"][number];

type InvitedSupplierCardProps = {
  eventSupplier: EventSupplierCardData;
  isPending: boolean;
  onSendNewLink: () => void;
  onExtendExpiry: (expiresAt: Date) => Promise<void> | void;
  onRevoke: () => Promise<void> | void;
};

const participationStyles: Record<string, string> = {
  SELECTED: "bg-slate-100 text-slate-700 border-slate-200",
  INVITED: "bg-blue-50 text-blue-700 border-blue-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DECLINED: "bg-amber-50 text-amber-700 border-amber-200",
  REVOKED: "bg-red-50 text-red-700 border-red-200",
};

function formatStatus(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function formatDate(date: Date | string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export default function InvitedSupplierCard({
  eventSupplier,
  isPending,
  onSendNewLink,
  onExtendExpiry,
  onRevoke,
}: InvitedSupplierCardProps) {
  const invitation = eventSupplier.invitation;
  const supplier = eventSupplier.supplier;
  const email = invitation?.email || supplier?.email;

  const invitationStatus = !invitation
    ? "Not invited"
    : invitation.revokedAt
      ? "Revoked"
      : invitation.expiresAt &&
          new Date(invitation.expiresAt).getTime() <= Date.now()
        ? "Expired"
        : invitation.status === "ACCEPTED"
          ? "Link accessed"
          : "Invitation pending";

  // console.log("invitation: " + JSON.stringify(invitation, null, 2));
  const isRevoked = invitationStatus === "Revoked";

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Building2 className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="min-w-0 space-y-1">
            <p className="truncate font-medium">
              {supplier?.name || invitation?.companyName || "External supplier"}
            </p>

            {supplier?.contactName && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <UserRound className="h-3.5 w-3.5" />
                {supplier.contactName}
              </p>
            )}

            {email && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                <span className="truncate">{email}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge
                variant="outline"
                className={participationStyles[eventSupplier.status] || ""}
              >
                {formatStatus(eventSupplier.status)}
              </Badge>

              <Badge variant="secondary">{invitationStatus}</Badge>
            </div>

            {invitation?.expiresAt && !isRevoked && (
              <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Invitation expires {formatDate(invitation.expiresAt)}
              </p>
            )}

            {invitation?.firstAccessedAt && (
              <p className="text-xs text-muted-foreground">
                First accessed {formatDate(invitation.firstAccessedAt)}
              </p>
            )}

            {invitation?.lastEmailSentAt && (
              <p className="text-xs text-muted-foreground">
                Last email sent {formatDate(invitation.lastEmailSentAt)}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Button onClick={onSendNewLink} disabled={isPending}>
            Send new link
          </Button>

          <ExtendExpiryDialog isPending={isPending} onSave={onExtendExpiry} />

          <RevokeInvitationDialog
            supplierName={supplier?.name || invitation?.companyName}
            isPending={isPending}
            onRevoke={onRevoke}
          />
        </div>
      </CardContent>
    </Card>
  );
}
