"use client";

import { AssetPhotoField } from "@/components/asset-photo-field";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useFormSuccessEffect } from "@/hooks/use-form-success";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createAsset, updateAsset, previewAssetCode } from "@/app/dashboard/assets/actions";
import type { Tables } from "@/lib/supabase/database.types";

type Category = Tables<"categories">;
type Office = Tables<"offices">;
type Asset = Tables<"assets">;

/** Adds `years` to an ISO date string (YYYY-MM-DD), returning "" if the
 * input date is missing/invalid. */
function addYears(dateStr: string, years: number): string {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setFullYear(date.getFullYear() + years);
  return date.toISOString().slice(0, 10);
}

export function AssetFormDialog({
  categories,
  offices,
  asset,
  copyFrom,
  trigger,
}: {
  categories: Category[];
  offices: Office[];
  asset?: Asset;
  copyFrom?: Asset;
  trigger?: React.ReactNode;
}) {
  const defaults = asset ?? copyFrom;

  const [showSubmitError, setShowSubmitError] =
    useState(false);

  const [open, setOpen] = useState(false);

  const [photoBusy, setPhotoBusy] = useState(false);
  const action = asset ? updateAsset.bind(null, asset.asset_id) : createAsset;
  const [state, formAction, isPending] = useActionState(action, null);

  const submitError =
    showSubmitError &&
    !isPending &&
    state &&
    "error" in state
      ? state.error
      : undefined;

  const [acquisitionDate, setAcquisitionDate] = useState(defaults?.acquisition_date ?? "");
  const [usefulLifeYears, setUsefulLifeYears] = useState(
    (defaults?.useful_life_years ?? 5).toString(),
  );
  const [expirationDate, setExpirationDate] = useState(defaults?.expiration_date ?? "");
  const [expirationTouched, setExpirationTouched] = useState(false);

  const [acquisitionCost, setAcquisitionCost] = useState(
    defaults?.acquisition_cost?.toString() ?? ""
  );

  const [preview, setPreview] = useState<{
    key: string;
    code: string;
  } | null>(null);

  const cost = Number(acquisitionCost);

  const validCost =
    acquisitionCost.trim() !== "" &&
    Number.isFinite(cost) &&
    cost >= 0;

  const assetType = validCost
    ? (cost < 50000 ? "ICS" : "PAR")
    : "";

  const validAcquisition =
    validCost &&
    /^\d{4}-\d{2}-\d{2}$/.test(acquisitionDate);

  const previewKey =
    acquisitionDate + "|" + acquisitionCost;

  const generatedCode =
    preview?.key === previewKey ? preview.code : "";

  useEffect(() => {

    if (!open || asset || !validAcquisition) return;

    let cancelled = false;

    const timer = setTimeout(async () => {

      try {
        const result = await previewAssetCode(
          acquisitionDate,
          acquisitionCost
        );

        if (!cancelled && "code" in result) {
          setPreview({
            key: previewKey,
            code: result.code
          });
        }

      } catch {
        // Final code will be generated on save.
      }

    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };

  }, [
    open,
    asset,
    validAcquisition,
    acquisitionDate,
    acquisitionCost,
    previewKey
  ]);

  function recalcExpiration(nextAcquisitionDate: string, nextUsefulLifeYears: string) {
    if (expirationTouched) return;
    const years = Number(nextUsefulLifeYears);
    if (!nextAcquisitionDate || !years || years <= 0) return;
    setExpirationDate(addYears(nextAcquisitionDate, years));
  }

  useFormSuccessEffect(
    state,
    asset ? "Asset updated." : "Asset added to the registry.",
    () => setOpen(false),
  );

  return (
    <Dialog
    open={open}
    onOpenChange={(next) => {

      setOpen(next);
      setShowSubmitError(false);

      if (next && !asset) {
        setAcquisitionDate(
    copyFrom?.acquisition_date ?? ""
  );
        setAcquisitionCost(
    copyFrom?.acquisition_cost?.toString() ?? ""
  );
        setPreview(null);
        setUsefulLifeYears(
    (copyFrom?.useful_life_years ?? 5).toString()
  );
        setExpirationDate(
    copyFrom?.expiration_date ?? ""
  );
        setExpirationTouched(false);
      }

    }}
  >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="h-4 w-4" /> Add Asset
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {asset ? "Edit Property Asset" : "Add New Property Asset"}
          </DialogTitle>
          <DialogDescription>
            {copyFrom && !asset
    ? "Copying " + copyFrom.asset_code +
      ". Review dates and department. Enter a new serial number, actual condition and photo if available."
    : "Register a non-consumable government asset."}
          </DialogDescription>
        </DialogHeader>

        <form
    method="post"
    onSubmit={e => {

      e.preventDefault();

      if (photoBusy || isPending) return;

      const data = new FormData(e.currentTarget);

      setShowSubmitError(true);

      startTransition(() => {
        formAction(data);
      });

    }}
    className={
      "space-y-4" +
      (submitError
        ? " rounded-md ring-1 ring-destructive/60"
        : "")
    }
  >

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="acquisition_date">Acquisition Date</Label>
              <Input
                id="acquisition_date"
                name="acquisition_date"
                type="date"
                required
                value={acquisitionDate}
                onChange={(e) => {
                  setAcquisitionDate(e.target.value);
                  recalcExpiration(e.target.value, usefulLifeYears);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="acquisition_cost">Acquisition Cost (₱)</Label>
              <Input
                id="acquisition_cost"
                name="acquisition_cost"
                type="number"
                step="0.01"
                min="0"
                required
                value={acquisitionCost}
                onChange={(e) => setAcquisitionCost(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3 space-y-1">

            <p className="text-xs text-muted-foreground">
              Property Classification
            </p>

            <p className="font-semibold">
              {assetType === "ICS"
                ? "ICS ? Inventory Custodian Slip"
                : assetType === "PAR"
                ? "PAR ? Property Acknowledgement Receipt"
                : "Enter acquisition cost"}
            </p>

          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="asset_code">Property / Asset Code</Label>
              <Input
                id="asset_code"
                name="asset_code"
                readOnly
                value={
                  asset?.asset_code ??
                  (
                    generatedCode ||
                    (
                      validAcquisition
                        ? assetType + "-" +
                          acquisitionDate.slice(0, 4) +
                          "-AUTO"
                        : ""
                    )
                  )
                }
                className="bg-muted font-mono"
                placeholder="Auto-generated"
              />

              <p className="text-xs text-muted-foreground">
                {asset
                  ? "Existing asset code is retained."
                  : "Preview only. Final code is assigned when saved."}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="category_id">Category</Label>
              <Select name="category_id" defaultValue={defaults?.category_id?.toString()}>
                <SelectTrigger id="category_id" className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem
                      key={category.category_id}
                      value={category.category_id.toString()}
                    >
                      {category.category_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="asset_name">Asset Name</Label>
            <Input
              id="asset_name"
              name="asset_name"
              required
              defaultValue={defaults?.asset_name}
              placeholder="e.g. HP LaserJet Pro M404n"
            />
          </div>

          <div className="space-y-4 rounded-lg border p-3">

            <AssetPhotoField
              currentPath={asset?.photo_path}
              onBusyChange={setPhotoBusy}
            />

            <div className="space-y-2">

              <Label htmlFor="asset_condition">
                Asset Condition
              </Label>

              <select
                id="asset_condition"
                name="asset_condition"
                required
                defaultValue={asset?.asset_condition ?? ""}
                className="min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >

                <option value="">
                  Select condition
                </option>

                {[
                  "Brand New",
                  "Good",
                  "Fair",
                  "Poor",
                  "Needs Repair",
                  "Unserviceable"
                ].map(value => (

                  <option key={value} value={value}>
                    {value}
                  </option>

                ))}

              </select>

            </div>

          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Asset Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={defaults?.description ?? ""}
              placeholder="Full description of the asset"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" name="brand" defaultValue={defaults?.brand ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Input id="model" name="model" defaultValue={defaults?.model ?? ""} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="serial_number">Serial Number</Label>
            <Input
              id="serial_number"
              name="serial_number"
              defaultValue={asset?.serial_number ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="useful_life_years">Useful Life (Years)</Label>
            <Input
              id="useful_life_years"
              name="useful_life_years"
              type="number"
              min="1"
              value={usefulLifeYears}
              onChange={(e) => {
                setUsefulLifeYears(e.target.value);
                recalcExpiration(acquisitionDate, e.target.value);
              }}
            />
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Lifecycle & Expiry Dates
            </p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="expiration_date">Expiry / End of Useful Life</Label>
                  <Input
                    id="expiration_date"
                    name="expiration_date"
                    type="date"
                    value={expirationDate}
                    onChange={(e) => {
                      setExpirationDate(e.target.value);
                      setExpirationTouched(true);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Auto-filled from acquisition date + useful life. Edit to override.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expiry_alert_days_before">
                    Notify (days before expiry)
                  </Label>
                  <Input
                    id="expiry_alert_days_before"
                    name="expiry_alert_days_before"
                    type="number"
                    min="0"
                    defaultValue={defaults?.expiry_alert_days_before ?? 30}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="warranty_expiry">Warranty Expiry Date</Label>
                  <Input
                    id="warranty_expiry"
                    name="warranty_expiry"
                    type="date"
                    defaultValue={defaults?.warranty_expiry ?? ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="warranty_alert_days_before">
                    Notify (days before warranty ends)
                  </Label>
                  <Input
                    id="warranty_alert_days_before"
                    name="warranty_alert_days_before"
                    type="number"
                    min="0"
                    defaultValue={defaults?.warranty_alert_days_before ?? 30}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="next_service_date">Next Service / Maintenance</Label>
                  <Input
                    id="next_service_date"
                    name="next_service_date"
                    type="date"
                    defaultValue={defaults?.next_service_date ?? ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maintenance_alert_days_before">
                    Notify (days before service)
                  </Label>
                  <Input
                    id="maintenance_alert_days_before"
                    name="maintenance_alert_days_before"
                    type="number"
                    min="0"
                    defaultValue={defaults?.maintenance_alert_days_before ?? 30}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="assigned_office_id">Assigned Department</Label>
            <Select
              name="assigned_office_id"
              defaultValue={defaults?.assigned_office_id?.toString()}
            >
              <SelectTrigger id="assigned_office_id" className="w-full">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {offices.map((office) => (
                  <SelectItem key={office.office_id} value={office.office_id.toString()}>
                    {office.office_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea id="remarks" name="remarks" defaultValue={asset?.remarks ?? ""} rows={2} />
          </div>

          {submitError && (

    <p
      className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
      role="alert"
    >
      {submitError}
    </p>

  )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={photoBusy || (isPending || !validAcquisition)}>
              {isPending ? "Saving..." : "Save Asset Record"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
