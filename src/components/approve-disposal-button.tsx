"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { markDisposalApproved } from "@/app/dashboard/disposal/actions";

export function ApproveDisposalButton({
  disposalId,
}: {
  disposalId: number;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const normalizedReason = reason.trim();

  function handleApprove() {
    if (!normalizedReason) {
      toast.error("Please provide a reason for approval.");
      return;
    }

    startTransition(async () => {
      const result = await markDisposalApproved(
        disposalId,
        normalizedReason
      );

      if (result?.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Disposal record approved successfully.");

      setReason("");
      setOpen(false);
    });
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={isPending}
        onClick={() => setOpen(true)}
      >
        Mark Approved
      </Button>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (isPending) return;

          setOpen(nextOpen);

          if (!nextOpen) {
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Disposal Record</DialogTitle>

            <DialogDescription>
              Please provide a reason for approving this disposal or
              write-off request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label
              htmlFor="approval-reason"
              className="text-sm font-medium"
            >
              Approval Reason <span className="text-destructive">*</span>
            </label>

            <Textarea
              id="approval-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Enter the reason for approving this disposal..."
              rows={4}
              maxLength={1000}
              required
              disabled={isPending}
              aria-invalid={!normalizedReason}
            />

            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Required before approval.</span>
              <span>{reason.length}/1000</span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>

            <Button
              type="button"
              disabled={isPending || !normalizedReason}
              onClick={handleApprove}
            >
              {isPending ? "Approving..." : "Confirm Approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}