import { CLEAN_CONTROL_CSV, PLANTED_LEAK_CSV } from "../demoData";

interface SamplePickerProps {
  onLoad: (name: string, csv: string) => void;
  disabled?: boolean;
}

export function SamplePicker({ onLoad, disabled }: SamplePickerProps) {
  return (
    <div className="sample-picker">
      <div className="sample-buttons">
        <button
          type="button"
          className="btn btn-demo"
          data-testid="demo-planted"
          disabled={disabled}
          onClick={() => onLoad("planted-leak.csv", PLANTED_LEAK_CSV)}
        >
          Load planted-leak demo
        </button>
        <button
          type="button"
          className="btn btn-demo"
          data-testid="demo-clean"
          disabled={disabled}
          onClick={() => onLoad("clean-control.csv", CLEAN_CONTROL_CSV)}
        >
          Load clean-control demo
        </button>
      </div>
      <p className="hint">
        Two synthetic datasets bundled offline: one with a planted shortcut column, one clean
        control with ordinary signal only.
      </p>
    </div>
  );
}
