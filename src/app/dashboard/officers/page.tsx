import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";

import { Pencil } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OfficerFormDialog } from "@/components/officer-form-dialog";
import { ArchiveButton } from "@/components/archive-button";
import { StatusBadge } from "@/components/status-badge";
import { PhotoLightbox } from "@/components/photo-lightbox";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { archiveOfficer } from "./actions";

export default async function OfficersPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const listParams = await searchParams;
  const profile = await requireUser();

  // Identify whether the logged-in user is an administrator.
  const isAdmin =
    String(profile.role).trim().toLowerCase() === "admin";

  const supabase = await createClient();

  const [{ data: offices }, { data: officers }] = await Promise.all([
    allRows(supabase.from("offices").select("*").is("archived_at", null).order("office_name").order("office_id")),

    allRows(supabase
      .from("accountable_officers")
      .select("*, offices(office_name)").is("archived_at", null)
      .order("last_name").order("officer_id")),
  ]);

  const officerList = makeList(officers, listParams, "officerList", ["first_name","last_name","employee_no","position","offices.office_name","contact_no","email","status"], ["Status|status","Office|offices.office_name"], ["Last name|last_name","First name|first_name","Employee no.|employee_no"]);
  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Accountable Officers
          </h1>

          <p className="text-sm text-muted-foreground">
            Personnel responsible for assigned government property
          </p>
        </div>

        {/* ADD OFFICER - ADMIN ONLY */}
        {isAdmin && (
          <OfficerFormDialog
            offices={offices ?? []}
            canManage={isAdmin}
          />
        )}
      </div>

      <Card>
        <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={officerList} /></div>
          {/* DESKTOP TABLE */}
          <div className="hidden min-w-0 overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14"></TableHead>
                  <TableHead>Employee No.</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead>Office</TableHead>
                  <TableHead>Contact No.</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>

                  {isAdmin && (
                    <TableHead className="text-right">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {officerList.rows.length > 0 ? (
                  officerList.rows.map((officer) => (
                    <TableRow key={officer.officer_id}>
                      <TableCell>
                        <PhotoLightbox
                          url={officer.photo_url}
                          alt={`${officer.first_name} ${officer.last_name}`}
                        />
                      </TableCell>

                      <TableCell className="font-medium">
                        {officer.employee_no ?? "—"}
                      </TableCell>

                      <TableCell>
                        {officer.first_name} {officer.last_name}
                      </TableCell>

                      <TableCell>
                        {officer.position ?? "—"}
                      </TableCell>

                      <TableCell>
                        {officer.offices?.office_name ?? "—"}
                      </TableCell>

                      <TableCell>
                        {officer.contact_no ?? "—"}
                      </TableCell>

                      <TableCell>
                        {officer.email ?? "—"}
                      </TableCell>

                      <TableCell>
                        <StatusBadge status={officer.status} />
                      </TableCell>

                      {/* ADMIN ACTIONS ONLY */}
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex flex-wrap justify-end gap-1">

                            {/* EDIT OFFICER */}
                            <OfficerFormDialog
                              offices={offices ?? []}
                              officer={officer}
                              canManage={isAdmin}
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Edit officer"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              }
                            />

                            {/* DELETE OFFICER */}
                            <ArchiveButton
                              action={archiveOfficer.bind(
                                null,
                                officer.officer_id,
                              )}
                              confirmMessage={`Archive officer "${officer.first_name} ${officer.last_name}"? The record will be preserved.`}
                            />
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={isAdmin ? 9 : 8}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No accountable officers registered yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* MOBILE CARDS */}
          <div className="space-y-3 lg:hidden">
            {officerList.rows.length > 0 ? (
              officerList.rows.map((officer) => (
                <div
                  key={officer.officer_id}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <PhotoLightbox
                        url={officer.photo_url}
                        alt={`${officer.first_name} ${officer.last_name}`}
                      />

                      <div className="min-w-0">
                        <p className="font-medium">
                          {officer.first_name} {officer.last_name}
                        </p>

                        <p className="truncate text-sm text-muted-foreground">
                          {officer.employee_no ?? "—"}
                        </p>
                      </div>
                    </div>

                    <StatusBadge status={officer.status} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">
                        Position
                      </p>
                      <p className="font-medium">
                        {officer.position ?? "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-muted-foreground">
                        Office
                      </p>
                      <p className="font-medium">
                        {officer.offices?.office_name ?? "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-muted-foreground">
                        Contact No.
                      </p>
                      <p className="font-medium">
                        {officer.contact_no ?? "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-muted-foreground">
                        Email
                      </p>
                      <p className="truncate font-medium">
                        {officer.email ?? "—"}
                      </p>
                    </div>
                  </div>

                  {/* MOBILE ADMIN ACTIONS ONLY */}
                  {isAdmin && (
                    <div className="mt-3 flex flex-wrap justify-end gap-1 border-t border-border/60 pt-2">

                      {/* EDIT OFFICER */}
                      <OfficerFormDialog
                        offices={offices ?? []}
                        officer={officer}
                        canManage={isAdmin}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Edit officer"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        }
                      />

                      {/* DELETE OFFICER */}
                      <ArchiveButton
                        action={archiveOfficer.bind(
                          null,
                          officer.officer_id,
                        )}
                        confirmMessage={`Archive officer "${officer.first_name} ${officer.last_name}"? The record will be preserved.`}
                      />
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No accountable officers registered yet.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
