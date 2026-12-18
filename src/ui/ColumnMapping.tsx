import type { Dataset } from "../engine/types";

interface ColumnMappingProps {
  dataset: Dataset;
  target: string;
  splitChoice: string;
  seedText: string;
  foldsText: string;
  running: boolean;
  onTargetChange: (value: string) => void;
  onSplitChange: (value: string) => void;
  onSeedChange: (value: string) => void;
  onFoldsChange: (value: string) => void;
  onRun: () => void;
}

export function ColumnMapping({
  dataset,
  target,
  splitChoice,
  seedText,
  foldsText,
  running,
  onTargetChange,
  onSplitChange,
  onSeedChange,
  onFoldsChange,
  onRun,
}: ColumnMappingProps) {
  return (
    <div className="mapping">
      <div className="field">
        <label htmlFor="target-column" className="label">
          Target column (the label to predict)
        </label>
        <select
          id="target-column"
          data-testid="target-select"
          value={target}
          onChange={(event) => onTargetChange(event.target.value)}
        >
          <option value="">Select the target column…</option>
          {dataset.header.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <p className="hint">Classification targets only (binary or a few classes).</p>
      </div>

      <div className="field">
        <label htmlFor="split-column" className="label">
          Train/test split column (optional)
        </label>
        <select
          id="split-column"
          data-testid="split-select"
          value={splitChoice}
          onChange={(event) => onSplitChange(event.target.value)}
        >
          <option value="">None</option>
          {dataset.header
            .filter((name) => name !== target)
            .map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
        </select>
        <p className="hint">
          Auto-selected when a column looks like train/test; used to check for rows shared
          across splits.
        </p>
      </div>

      <details className="advanced">
        <summary>Advanced (seed and folds)</summary>
        <div className="advanced-grid">
          <div className="field">
            <label htmlFor="seed-input" className="label">
              Seed
            </label>
            <input
              id="seed-input"
              type="number"
              min={0}
              step={1}
              value={seedText}
              onChange={(event) => onSeedChange(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="folds-input" className="label">
              Folds (k)
            </label>
            <input
              id="folds-input"
              type="number"
              min={2}
              max={20}
              step={1}
              value={foldsText}
              onChange={(event) => onFoldsChange(event.target.value)}
            />
          </div>
        </div>
        <p className="hint">
          The same seed always produces the same folds, tree and bootstrap resamples.
        </p>
      </details>

      <div className="run-row">
        <button
          type="button"
          className="btn btn-primary"
          data-testid="run-audit"
          disabled={running || target === ""}
          onClick={onRun}
        >
          {running ? "Running audit…" : "Run audit"}
        </button>
        <span className="hint">
          Deterministic checks, seeded cross-validation and leave-one-feature-out ablation run in
          this tab.
        </span>
      </div>
    </div>
  );
}
