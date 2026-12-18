interface ExportBarProps {
  droppedColumns: string[];
  dedupe: boolean;
  onDedupeChange: (value: boolean) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

export function ExportBar({
  droppedColumns,
  dedupe,
  onDedupeChange,
  onExportJson,
  onExportCsv,
}: ExportBarProps) {
  return (
    <section className="card export-card" aria-label="Export">
      <h2>Export evidence</h2>
      <p className="section-intro">
        The JSON report contains the full audit record: dataset shape, config, thresholds,
        findings, ablations and single-feature scan. The cleaned CSV applies your checked column
        drops and optional row de-duplication.
      </p>
      <div className="export-actions">
        <button type="button" className="btn btn-primary" data-testid="export-json" onClick={onExportJson}>
          Download JSON report
        </button>
        <button type="button" className="btn btn-secondary" data-testid="export-cleaned" onClick={onExportCsv}>
          Download cleaned CSV
        </button>
      </div>
      <div className="export-options">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={dedupe}
            onChange={(event) => onDedupeChange(event.target.checked)}
          />
          Remove exact duplicate rows
        </label>
        <span className="hint">
          {droppedColumns.length > 0
            ? `Dropping columns: ${droppedColumns.join(", ")}`
            : "No columns are selected to drop."}
        </span>
      </div>
    </section>
  );
}
