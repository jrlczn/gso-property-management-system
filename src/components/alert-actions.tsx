"use client";

import {
  useId,
  useRef,
  useState
} from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

import {
  updateAlertStatus
} from "@/app/dashboard/alerts/actions";

type Props = {

  alertId: number;
  status: string;
  assetName?: string;
  assetCode?: string;
  alertType?: string;
  alertMessage?: string;

  resolutionNotes?: string | null;
  resolvedByName?: string | null;
  resolvedAt?: string | null;

};

export function AlertActions({
  alertId,
  status,
  assetName,
  assetCode,
  alertType,
  alertMessage,
  resolutionNotes,
  resolvedByName,
  resolvedAt
}: Props) {

  const notesId = useId();

  const locked = useRef(false);

  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [isPending, setIsPending] =
    useState(false);


  async function act(
    next: "read" | "resolved"
  ) {

    if (locked.current) return;

    setError("");

    if (
      next === "resolved" &&
      notes.trim().length < 10
    ) {

      setError(
        "Resolution notes must contain at least 10 characters."
      );

      return;

    }

    locked.current = true;
    setIsPending(true);

    try {

      const result = await updateAlertStatus(
        alertId,
        next,
        next === "resolved" ? notes.trim() : ""
      );

      if (result?.error) {

        setError(result.error);
        toast.error(result.error);

        return;

      }

      toast.success(
        next === "read"
          ? "Marked as read."
          : "Alert successfully resolved."
      );

      if (next === "resolved") {

        setOpen(false);
        setNotes("");

      }

    } catch {

      const message =
        "Unable to update alert. Please try again.";

      setError(message);
      toast.error(message);

    } finally {

      locked.current = false;
      setIsPending(false);

    }

  }


  // SHOW SAVED RESOLUTION INFORMATION

  if (status === "resolved") {

    return (

      <Dialog open={open} onOpenChange={setOpen}>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setOpen(true)}
        >
          View Notes
        </Button>

        <DialogContent className="sm:max-w-lg">

          <DialogHeader>

            <DialogTitle>
              Resolution Details
            </DialogTitle>

            <DialogDescription>
              Recorded action taken for this alert.
            </DialogDescription>

          </DialogHeader>

          <div className="space-y-4">

            <div className="rounded-lg border p-3">

              <p className="font-semibold">
                {assetName ?? "Property Asset"}
              </p>

              <p className="text-xs text-muted-foreground">
                {assetCode}
              </p>

              <p className="mt-2 text-sm">
                {alertMessage}
              </p>

            </div>

            <div className="space-y-1">

              <Label>Resolution Notes</Label>

              <p className="whitespace-pre-wrap break-words rounded-md border bg-muted/30 p-3 text-sm">

                {resolutionNotes ||
                  "No notes recorded for this previously resolved alert."}

              </p>

            </div>

            <div className="space-y-1">

              <Label>Resolved By</Label>

              <p className="text-sm">
                {resolvedByName ?? "Not recorded"}
              </p>

            </div>

            <div className="space-y-1">

              <Label>Resolved At</Label>

              <p className="text-sm">

                {resolvedAt
                  ? new Date(resolvedAt)
                      .toLocaleString("en-PH", {
                        timeZone: "Asia/Manila"
                      })
                  : "Not recorded"}

              </p>

            </div>

          </div>

          <div className="flex justify-end">

            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>

          </div>

        </DialogContent>

      </Dialog>

    );

  }


  // PENDING AND READ ALERTS

  return (

    <div className="flex flex-wrap justify-end gap-1">

      {status === "pending" && (

        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={() => void act("read")}
        >

          Mark Read

        </Button>

      )}


      <Dialog
        open={open}
        onOpenChange={next => {

          if (locked.current) return;

          setOpen(next);

          if (next) {
            setError("");
          }

        }}
      >

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => {

            setError("");
            setOpen(true);

          }}
        >

          Resolve

        </Button>


        <DialogContent
          className="sm:max-w-lg"
          showCloseButton={!isPending}
        >

          <DialogHeader>

            <DialogTitle>
              Resolve Alert
            </DialogTitle>

            <DialogDescription>

              Provide an explanation of the action
              taken before resolving this alert.

            </DialogDescription>

          </DialogHeader>


          <div className="space-y-3 rounded-lg border bg-muted/20 p-3">

            <div>

              <p className="text-xs text-muted-foreground">
                Asset
              </p>

              <p className="font-semibold">
                {assetName ?? "Property Asset"}
              </p>

              <p className="text-xs text-muted-foreground">
                {assetCode}
              </p>

            </div>

            <div>

              <p className="text-xs text-muted-foreground">
                Alert Type
              </p>

              <p className="font-medium">
                {alertType}
              </p>

            </div>

            <div>

              <p className="text-xs text-muted-foreground">
                Alert Message
              </p>

              <p className="break-words text-sm">
                {alertMessage}
              </p>

            </div>

          </div>


          <form
            onSubmit={e => {

              e.preventDefault();

              void act("resolved");

            }}
            className="space-y-4"
          >

            <div className="space-y-2">

              <Label htmlFor={notesId}>
                Resolution Notes *
              </Label>

              <Textarea
                id={notesId}
                value={notes}
                required
                minLength={10}
                maxLength={1000}
                rows={5}
                disabled={isPending}
                aria-invalid={!!error}
                placeholder="Describe the action taken to resolve this alert..."
                onChange={e => {

                  setNotes(e.target.value);
                  setError("");

                }}
                className={
                  error
                    ? "border-destructive"
                    : ""
                }
              />

              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">

                <span>
                  Minimum 10 characters.
                </span>

                <span>
                  {notes.length}/1000
                </span>

              </div>

            </div>


            <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">

              The administrator name, resolution
              date and time will be recorded
              automatically.

            </div>


            {error && (

              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
              >

                {error}

              </p>

            )}


            <div className="flex flex-wrap justify-end gap-2">

              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={
                  isPending ||
                  notes.trim().length < 10 ||
                  notes.length > 1000
                }
              >

                {isPending
                  ? "Saving..."
                  : "Confirm Resolution"}

              </Button>

            </div>

          </form>

        </DialogContent>

      </Dialog>

    </div>

  );

}
