export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-line bg-white p-6 text-sm text-muted" role="status" aria-live="polite">
      {label}
    </div>
  );
}
