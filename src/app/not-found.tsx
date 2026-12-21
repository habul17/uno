import { TopBar } from "@/components/TopBar";

// Our own 404, so it stays dark like the rest of the app.
export default function NotFound() {
  return (
    <main className="shell">
      <TopBar title="Not found" back={{ href: "/", label: "Back to Today" }} />
      <div className="body">
        <p className="mu">This page doesn&apos;t exist, or it was deleted.</p>
      </div>
    </main>
  );
}
