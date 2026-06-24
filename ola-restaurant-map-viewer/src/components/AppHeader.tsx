import { MapPinned } from "lucide-react";

export function AppHeader() {
  return (
    <header className="border-b border-line bg-white px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-white">
          <MapPinned aria-hidden="true" size={22} />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-ink">Ola Restaurant Map Viewer</h1>
          <p className="text-sm text-muted">Discover and review restaurant coverage across Bangkok</p>
        </div>
      </div>
    </header>
  );
}
