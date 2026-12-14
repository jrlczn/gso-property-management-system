import { allRows as loadOfficerRows } from "@/components/record-list-tools";
import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import { ArchiveButton } from "@/components/archive-button";
import { CreateStaffDialog } from "@/components/create-staff-dialog";
import { UserRowActions } from "@/components/user-row-actions";
import { CategoryFormDialog } from "@/components/category-form-dialog";
import { OfficeFormDialog } from "@/components/office-form-dialog";
import { TeamMemberFormDialog } from "@/components/team-member-form-dialog";
import { BrandingForm } from "@/components/branding-form";
import { PhotoLightbox } from "@/components/photo-lightbox";
import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { archiveCategory, archiveOffice, archiveTeamMember } from "./actions";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const listParams = await searchParams;
  const profile = await requireAdmin();
  const supabase = await createClient();

  const [
    { data: users },
    { data: categories },
    { data: offices },
    { data: teamMembers },
    { data: siteSettings },
  ] = await Promise.all([
    allRows(supabase.from("profiles").select("*").order("created_at").order("id")),
    allRows(supabase.from("categories").select("*").is("archived_at", null).order("category_name").order("category_id")),
    allRows(supabase.from("offices").select("*").is("archived_at", null).order("office_name").order("office_id")),
    allRows(supabase.from("team_members").select("*").is("archived_at", null).order("sort_order").order("id")),
    supabase.from("site_settings").select("*").eq("id", true).maybeSingle(),
  ]);

  const tab = typeof listParams.tab === "string" && ["users","categories","offices","team","branding"].includes(listParams.tab) ? listParams.tab : "users";
  const userList = makeList(users, listParams, "userList", ["full_name","email","role","status"], ["Role|role","Status|status"], ["Name|full_name","Email|email","Created date|created_at"], "users");
  const categoryList = makeList((categories ?? []).map(r => ({...r, detail: r.description?.trim() ? "With description" : "Without description"})), listParams, "categoryList", ["category_name","description"], ["Description|detail"], ["Name|category_name","ID|category_id"], "categories");
  const officeList = makeList((offices ?? []).map(r => ({...r, headState: r.office_head?.trim() ? "With office head" : "Without office head"})), listParams, "officeList", ["office_name","office_head","phone_number"], ["Phone number|phone_number","Office head|headState"], ["Office name|office_name","Office head|office_head"], "offices");
  const teamList = makeList(teamMembers, listParams, "teamList", ["name","year_level","course","email"], ["Year level|year_level","Course|course"], ["Name|name","Display order|sort_order"], "team");
  const officerResult = await loadOfficerRows(
    supabase
      .from("accountable_officers")
      .select("officer_id, first_name, last_name, office_id").is("archived_at", null)
      .eq("status", "active")
      .not("office_id", "is", null)
      .order("officer_id")
  ).catch(() => null);

  const linkedOfficerIds = new Set(
    (users ?? [])
      .map(user => user.accountable_officer_id)
      .filter(id => id != null)
  );

  const officerOptions = (officerResult?.data ?? [])
    .filter(officer =>
      !linkedOfficerIds.has(officer.officer_id)
    )
    .map(officer => ({
      id: officer.officer_id,
      name: officer.first_name + " " + officer.last_name,
      office: (offices ?? []).find(
        office => office.office_id === officer.office_id
      )?.office_name ?? "Unassigned"
    }))
    .filter(officer => officer.office !== "Unassigned")
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage user accounts, categories, and offices
        </p>
      </div>

      <Tabs key={tab} defaultValue={tab}>
        <TabsList>
          <TabsTrigger value="users">User Accounts</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="offices">Offices</TabsTrigger>
          <TabsTrigger value="team">Homepage Team</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <div className="flex justify-end">
            <CreateStaffDialog
    officerOptions={officerOptions}
    officerLoadFailed={!officerResult}
  />
          </div>
          <Card>
            <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={userList} /></div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Role / Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {userList.rows.length > 0 ? (
                    userList.rows.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">
                          {u.full_name ?? "—"}
                          {u.id === profile.id && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              (you)
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <StatusBadge status={u.status} />
                        </TableCell>
                        <TableCell>
                          <UserRowActions
                            userId={u.id}
                            role={u.role}
                            status={u.status}
                            isSelf={u.id === profile.id}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No accounts yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-end">
            <CategoryFormDialog />
          </div>
          <Card>
            <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={categoryList} /></div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryList.rows.length > 0 ? (
                    categoryList.rows.map((c) => (
                      <TableRow key={c.category_id}>
                        <TableCell className="font-medium">
                          {c.category_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {c.description ?? "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <CategoryFormDialog record={c} />
                          <ArchiveButton
                            action={archiveCategory.bind(null, c.category_id)}
                            confirmMessage={`Archive category "${c.category_name}"?`}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                        No categories yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="offices" className="space-y-4">
          <div className="flex justify-end">
            <OfficeFormDialog />
          </div>
          <Card>
            <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={officeList} /></div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Head</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {officeList.rows.length > 0 ? (
                    officeList.rows.map((o) => (
                      <TableRow key={o.office_id}>
                        <TableCell className="font-medium">{o.office_name}</TableCell>
                        <TableCell>{o.office_head ?? "—"}</TableCell>
                        <TableCell>{o.phone_number ?? "—"}</TableCell>
                        <TableCell className="text-right">
                          <OfficeFormDialog record={o} />
                          <ArchiveButton
                            action={archiveOffice.bind(null, o.office_id)}
                            confirmMessage={`Archive office "${o.office_name}"?`}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No offices yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <div className="flex justify-end">
            <TeamMemberFormDialog nextSortOrder={(teamMembers?.length ?? 0) + 1} />
          </div>
          <Card>
            <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={teamList} /></div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-14"></TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Year / Course</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Order</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamList.rows.length > 0 ? (
                    teamList.rows.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <PhotoLightbox url={m.photo_url} alt={m.name} shape="square" />
                        </TableCell>
                        <TableCell className="font-medium">{m.name}</TableCell>
                        <TableCell>
                          {m.year_level} &middot; {m.course}
                        </TableCell>
                        <TableCell>{m.email}</TableCell>
                        <TableCell>{m.sort_order}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            <TeamMemberFormDialog
                              member={m}
                              nextSortOrder={m.sort_order}
                            />
                            <ArchiveButton
                              action={archiveTeamMember.bind(null, m.id)}
                              confirmMessage={`Remove "${m.name}" from the homepage?`}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        No team members yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding" className="space-y-4">
          <Card>
            <CardContent className="max-w-md">
              <BrandingForm settings={siteSettings ?? null} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
