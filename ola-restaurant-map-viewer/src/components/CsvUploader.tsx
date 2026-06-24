import { Upload } from "lucide-react";
import { useRef, useState } from "react";

export function CsvUploader({
  filename,
  onUpload,
}: {
  filename: string;
  onUpload: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  function acceptFile(file: File | undefined) {
    if (file) onUpload(file);
  }

  return (
    <section
      className={`rounded-lg border p-3 ${dragging ? "border-brand bg-teal-50" : "border-line bg-white"}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        acceptFile(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        aria-label="Upload restaurant CSV or Excel file"
        onChange={(event) => acceptFile(event.target.files?.[0])}
      />
      <button
        className="flex w-full items-center justify-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-brand"
        type="button"
        onClick={() => inputRef.current?.click()}
      >
        <Upload aria-hidden="true" size={17} />
        Upload file
      </button>
      <p className="mt-2 truncate text-xs text-muted">Loaded: {filename || "No file loaded"}</p>
      <p className="mt-1 text-xs text-muted">CSV, XLSX, and XLS supported. Maximum upload size is 50 MB.</p>
    </section>
  );
}
