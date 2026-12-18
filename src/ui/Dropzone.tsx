import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

interface DropzoneProps {
  onLoad: (name: string, csv: string) => void;
}

export function Dropzone({ onLoad }: DropzoneProps) {
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const text = await file.text();
    onLoad(file.name, text);
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    void handleFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    void handleFiles(event.dataTransfer.files);
  }

  return (
    <div className="dropzone-wrap">
      <div
        className={`dropzone${dragOver ? " dropzone-over" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <div className="dropzone-icon" aria-hidden="true">
          ⇪
        </div>
        <div>
          <p className="dropzone-title">Drop a labelled CSV here</p>
          <p className="hint">
            RFC 4180 CSV, one header row, one row per example. Up to 20,000 rows and 200 columns.
            Files never leave this tab.
          </p>
        </div>
        <div className="dropzone-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => inputRef.current?.click()}
          >
            Choose file
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setPasting((value) => !value)}
          >
            {pasting ? "Hide paste box" : "Paste CSV"}
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="visually-hidden"
          data-testid="file-input"
          onChange={onFileChange}
        />
      </div>

      {pasting && (
        <div className="paste-panel">
          <label htmlFor="paste-csv" className="label">
            Paste CSV text
          </label>
          <textarea
            id="paste-csv"
            className="paste-area"
            rows={6}
            value={pasteText}
            placeholder="outcome,age,bmi,...&#10;1,42,24.1,..."
            onChange={(event) => setPasteText(event.target.value)}
          />
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="use-pasted"
            disabled={pasteText.trim() === ""}
            onClick={() => onLoad("pasted.csv", pasteText)}
          >
            Use pasted CSV
          </button>
        </div>
      )}
    </div>
  );
}
