import Link from "next/link";
import { TopBar } from "@/components/TopBar";

// Our own 404, so it looks like the rest of the app.
export default function NotFound() {
  return (
    <main className="shell">
      <TopBar title="Not found" />
      <div className="words">
        <Link href="/" className="btn main t-heading">
          Go to Today
        </Link>
      </div>
    </main>
  );
}
