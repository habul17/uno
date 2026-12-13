import { Tabs } from "@/components/Tabs";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <Tabs />
      <main className="shell">{children}</main>
    </>
  );
}
