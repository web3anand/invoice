import { useEffect, useState } from "react";
import {
  CloudDownload,
  CloudUpload,
  Download,
  Loader2,
  Upload,
} from "lucide-react";
import {
  backupToDrive,
  downloadBackup,
  driveAutoOn,
  getGoogleClientId,
  lastDriveBackup,
  restoreBackupFile,
  restoreFromDrive,
  setDriveAuto,
  setGoogleClientId,
} from "@/features/bills/drive-backup";
import { useBills } from "@/features/bills/store";
import { inputClass, btnPrimary, btnGhost } from "@/features/bills/components/ui";

function when(iso: string): string {
  if (!iso) return "Not backed up to Google yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not backed up to Google yet";
  return `Last Google backup ${date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" })}`;
}


export function PhoneBackup() {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [clientId, setClientId] = useState("");
  const [auto, setAuto] = useState(false);
  const [last, setLast] = useState("");

  useEffect(() => {
    setClientId(getGoogleClientId());
    setAuto(driveAutoOn());
    setLast(lastDriveBackup());
  }, []);

  useEffect(() => {
    if (!auto || !getGoogleClientId()) return;
    let timer = 0;
    const unsub = useBills.subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void backupToDrive(true)
          .then(() => {
            const stamp = lastDriveBackup();
            setLast(stamp);
            setNote("");
          })
          .catch(() => {
            /* Stay quiet. The phone copy is already saved. */
          });
      }, 4000);
    });
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, [auto, clientId]);

  async function run(action: () => Promise<void> | void) {
    setBusy(true);
    setNote("");
    try {
      await action();
      setLast(lastDriveBackup());
    } catch (error) {
      setNote(error instanceof Error ? error.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl bg-surface p-5 sm:p-6">
      <div>
        <div>
          <h2 className="text-base font-semibold text-ink">Backups</h2>
          <p className="mt-0.5 text-xs text-muted">
            Optional. Keep a copy in Google Drive or as a file on this device.
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-muted">Last Drive backup: <span className="text-ink">{when(last)}</span></p>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          className={btnPrimary}
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await backupToDrive(false);
              setNote("Backed up to Google Drive successfully.");
            })
          }
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CloudUpload className="size-4" />
          )}
          Back up to Drive
        </button>
        <button
          type="button"
          className={btnGhost}
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const ok = window.confirm("Replace this workspace's bills with the Google Drive backup?");
              if (!ok) return;
              await restoreFromDrive();
              setNote("Restored from Google Drive successfully.");
            })
          }
        >
          <CloudDownload className="size-4" />
          Restore from Drive
        </button>
        <button
          type="button"
          className={btnGhost}
          onClick={() => downloadBackup()}
        >
          <Download className="size-4" />
          Download backup file
        </button>
        <label className={`${btnGhost} cursor-pointer`}>
          <Upload className="size-4" />
          <span>Restore from file</span>
          <input
            type="file"
            accept="application/json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void run(async () => {
                const ok = window.confirm("Replace this workspace's bills with this backup file?");
                if (!ok) return;
                await restoreBackupFile(file);
                setNote("Restored from the backup file successfully.");
              });
            }}
          />
        </label>
      </div>

      {note ? (
        <p className="mt-3 text-xs text-muted">
          {note}
        </p>
      ) : null}

      <details className="mt-4 border-t border-line pt-3">
        <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
          Google Drive settings
        </summary>
        <p className="mt-1.5 text-xs text-muted">
          To enable automated Google Drive sync, register a Web Client ID in Google Cloud Console with your app's origin URL authorized.
        </p>
        <div className="mt-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Google client ID</span>
            <input
              className={inputClass}
              value={clientId}
              spellCheck={false}
              autoComplete="off"
              placeholder="e.g. 123456789-xxxx.apps.googleusercontent.com"
              onChange={(event) => setClientId(event.target.value)}
            />
          </label>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                setGoogleClientId(clientId);
                setNote("Google client ID saved on this device.");
              }}
            >
              Save client ID
            </button>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink select-none">
            <input
              type="checkbox"
              className="size-4 rounded accent-accent"
              checked={auto}
              onChange={(event) => {
                setDriveAuto(event.target.checked);
                setAuto(event.target.checked);
              }}
            />
            <span>Back up automatically to Google Drive on bill changes</span>
          </label>
        </div>
      </details>
    </section>
  );
}
