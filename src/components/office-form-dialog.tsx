"use client";

import { useActionState, useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { useFormSuccessEffect } from "@/hooks/use-form-success";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createOffice, updateOffice } from "@/app/dashboard/settings/actions";

export function OfficeFormDialog({ record }: { record?: { office_id: number; office_name: string | null; office_head: string | null; phone_number: string | null } }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(record ? updateOffice.bind(null, record.office_id) : createOffice, null);

  useFormSuccessEffect(state, record ? "Office updated." : "Office added.", () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {record ? <><Pencil className="h-4 w-4" /> Edit</> : <><Plus className="h-4 w-4" /> Add Office</>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{record ? "Edit Office" : "Add Office / Department"}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="office_name">Name</Label>
            <Input id="office_name" name="office_name" defaultValue={record?.office_name ?? ""} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="office_head">Office Head</Label>
            <Input id="office_head" name="office_head" defaultValue={record?.office_head ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone_number">Phone Number</Label>
            <Input id="phone_number" name="phone_number" defaultValue={record?.phone_number ?? ""} type="tel" placeholder="e.g. 09123456789" />
          </div>
          {state && "error" in state && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
