import { AlertTriangle } from "lucide-react";

export function MapErrorState({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex h-full min-h-96 items-center justify-center bg-slate-50 p-6">
      <div className="max-w-xl rounded-lg border border-line bg-white p-6 shadow-panel">
        <div className="mb-3 flex items-center gap-2 text-accent">
          <AlertTriangle aria-hidden="true" />
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
        </div>
        <p className="text-sm leading-6 text-muted">{message}</p>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-ink">
          <li>Create a Google Cloud project.</li>
          <li>Enable the Maps JavaScript API.</li>
          <li>Create a browser API key.</li>
          <li>Restrict the key by HTTP referrer.</li>
          <li>Restrict the key to the Maps JavaScript API.</li>
          <li>Create and configure a Google Map ID.</li>
          <li>Add both values to your environment file.</li>
        </ol>
      </div>
    </div>
  );
}
