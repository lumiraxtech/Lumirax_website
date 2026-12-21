import { useState, useEffect, type ReactNode } from "react";
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Input({
  label,
  value,
  onChange,
  type = "text",
  ...props
}: {
  label: string;
  value: any;
  onChange: (value: string) => void;
  type?: string;
  [key: string]: any;
}) {
  return (
    <Field label={label}>
      <input
        type={type}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </Field>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: any;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        value={value ?? ""}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          if (e.target.value !== "")
            onChange(
              Math.min(
                max ?? 100000,
                Math.max(min ?? -100000, +e.target.value),
              ),
            );
        }}
      />
    </Field>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: any;
  options: (string | string[])[];
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const [v, n] = Array.isArray(o) ? o : [o, o];
          return (
            <option key={v} value={v}>
              {n}
            </option>
          );
        })}
      </select>
    </Field>
  );
}
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: any;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={!!value}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
export function TextArea({
  label,
  value,
  onChange,
  rows = 4,
}: {
  label: string;
  value: any;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <Field label={label}>
      <textarea
        value={value ?? ""}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}
export function JsonField({
  label,
  value,
  onApply,
  validate,
}: {
  label: string;
  value: any;
  onApply: (v: any) => void;
  validate?: (v: any) => unknown;
}) {
  const [draft, set] = useState(JSON.stringify(value, null, 2)),
    [error, setError] = useState("");
  useEffect(() => {
    set(JSON.stringify(value, null, 2));
    setError("");
  }, [JSON.stringify(value)]);
  return (
    <div className="json-field">
      <TextArea label={label} value={draft} onChange={set} rows={8} />
      <button
        className="small-button"
        onClick={() => {
          try {
            const parsed = JSON.parse(draft);
            if (
              !Array.isArray(parsed) ||
              parsed.length > 100 ||
              (!validate &&
                parsed.some(
                  (x) =>
                    !x ||
                    typeof x !== "object" ||
                    Object.values(x).some(
                      (v) =>
                        !["string", "number", "boolean"].includes(typeof v),
                    ),
                ))
            )
              throw new Error();
            validate?.(parsed);
            onApply(parsed);
            setError("");
          } catch (e) {
            setError(
              (e as Error).message || "請輸入有效的 JSON 陣列（最多 100 筆）",
            );
          }
        }}
      >
        套用內容
      </button>
      {error && <small className="error-text">{error}</small>}
    </div>
  );
}
