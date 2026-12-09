"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/supabase/database.types";

const statusTabs = [
  { value: "all", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring Soon" },
  { value: "repair", label: "For Repair" },
  { value: "disposed", label: "Disposed" },
];

export function AssetFilterBar({ offices }: { offices: Tables<"offices">[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const status = searchParams.get("status") ?? "all";
  const office = searchParams.get("office") ?? "all";

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all" || value === "") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
      <div className="flex flex-wrap gap-1.5">
        {statusTabs.map((tab) => (
          <Button
            key={tab.value}
            size="sm"
            variant={status === tab.value ? "default" : "outline"}
            className={cn("rounded-full")}
            onClick={() => setParam("status", tab.value)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">

        <form
          className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const query = new FormData(e.currentTarget).get("q");
            setParam("q", String(query ?? ""));
          }}
        >
          <Input
            key={searchParams.get("q") ?? ""}
            name="q"
            type="search"
            aria-label="Search property assets"
            defaultValue={searchParams.get("q") ?? ""}
            placeholder="Search asset, code..."
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label="Search assets"
            className="max-md:size-11"
          >
            <Search className="h-4 w-4" />
          </Button>
        </form>
        <Select value={office} onValueChange={(value) => setParam("office", value)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {offices.map((o) => (
              <SelectItem key={o.office_id} value={o.office_id.toString()}>
                {o.office_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
