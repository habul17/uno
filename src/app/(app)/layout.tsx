import { MotionRoot, PageSlide } from "@/components/Motion";
import { Tabs } from "@/components/Tabs";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <MotionRoot>
      <PageSlide>{children}</PageSlide>
      <Tabs />
    </MotionRoot>
  );
}
