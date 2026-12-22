import { MotionRoot, PageSlide } from "@/components/Motion";
import { PopupRoot } from "@/components/Popup";
import { Tabs } from "@/components/Tabs";
import { Toasts } from "@/components/Toasts";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <MotionRoot>
      <PopupRoot>
        <PageSlide>{children}</PageSlide>
        <Tabs />
      </PopupRoot>
      <Toasts />
    </MotionRoot>
  );
}
