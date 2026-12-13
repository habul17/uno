"use client";

import { saveDetails } from "@/app/actions";

type Props = { appId: string; notes: string; liveUrl: string; repoUrl: string; folder: string };

export function Details({ appId, notes, liveUrl, repoUrl, folder }: Props) {
  const save = (key: "notes" | "liveUrl" | "repoUrl" | "folder", initial: string) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.target.value !== initial) void saveDetails(appId, { [key]: e.target.value });
  };
  return (
    <>
      <section className="col" style={{ gap: 8 }}>
        <h2>Notes</h2>
        <textarea aria-label="Notes" placeholder="Ideas, things you learned" defaultValue={notes} onBlur={save("notes", notes)} />
      </section>
      <section className="col" style={{ gap: 4 }}>
        <h2>Links</h2>
        <label className="kv"><span className="mu">Live site</span><input className="linkin" placeholder="Add link" defaultValue={liveUrl} onBlur={save("liveUrl", liveUrl)} /></label>
        <label className="kv"><span className="mu">GitHub</span><input className="linkin" placeholder="Add link" defaultValue={repoUrl} onBlur={save("repoUrl", repoUrl)} /></label>
        <label className="kv"><span className="mu">Folder</span><input className="linkin" placeholder="Add path" defaultValue={folder} onBlur={save("folder", folder)} /></label>
      </section>
    </>
  );
}
