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
import { createCategory, updateCategory } from "@/app/dashboard/settings/actions";

export function CategoryFormDialog({ record }: { record?: { category_id: number; category_name: string | null; description: string | null } }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(record ? updateCategory.bind(null, record.category_id) : createCategory, null);

  useFormSuccessEffect(state, record ? "Category updated." : "Category added.", () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {record ? <><Pencil className="h-4 w-4" /> Edit</> : <><Plus className="h-4 w-4" /> Add Category</>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{record ? "Edit Category" : "Add Category"}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category_name">Name</Label>
            <Input id="category_name" name="category_name" defaultValue={record?.category_name ?? ""} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input id="description" name="description" defaultValue={record?.description ?? ""} />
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
