import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireUser();
  const supabase = await createClient();
  const { data: siteSettings } = await supabase
    .from("site_settings")
    .select("logo_url")
    .eq("id", true)
    .maybeSingle();

  return (
    <SidebarProvider>
      <div className="shrink-0 print:hidden">
        <AppSidebar profile={profile} logoUrl={siteSettings?.logo_url ?? null} />
      </div>
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4 print:hidden">
          <SidebarTrigger className="shrink-0 max-md:size-11" />
          <Separator orientation="vertical" className="h-4" />
          <span className="min-w-0 text-sm font-medium leading-tight text-muted-foreground">
            Property Management System
          </span>
        </header>
        <div className="min-w-0 flex-1 space-y-4 p-3 sm:p-4 lg:space-y-6 lg:p-6 print:p-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
