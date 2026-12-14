"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type ArchiveResult = {
  success?: boolean;
  error?: string;
};

type ArchiveButtonProps = {
  action: (reason: string) => Promise<ArchiveResult>;
  confirmMessage?: string;
  showLabel?: boolean;
};

export function ArchiveButton({
  action,
  confirmMessage = "Are you sure you want to archive this record?",
  showLabel = false,
}: ArchiveButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleArchive() {
    if (isPending) return;

    const reason = window.prompt(confirmMessage + "\nEnter an archive reason (3–500 characters):")?.trim();
    if (!reason) return;
    if (reason.length < 3 || reason.length > 500) { toast.error("Enter 3–500 characters."); return; }

    setIsPending(true);

    try {
      const result = await action(reason);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.success) {
        toast.success("Record archived successfully."); router.refresh();
      }
    } catch {
      toast.error("Failed to archive record.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? "sm" : "icon-sm"}
      title="Archive record"
      aria-label="Archive record"
      onClick={handleArchive}
      disabled={isPending}
    >
      <Archive className="h-4 w-4" />
      {showLabel && (
        <span className="ml-2">
          {isPending ? "Archiving..." : "Archive"}
        </span>
      )}
    </Button>
  );
}