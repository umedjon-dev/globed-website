"use client";

import { useRef } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** 6-cell one-time-code input: paste fills all, Backspace goes back, onComplete fires on the 6th digit. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  status,
  disabled,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  status?: "error" | "success";
  disabled?: boolean;
  length?: number;
}) {
  const { t, f } = useT();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => (value[i] && value[i] !== " " ? value[i] : ""));
  const join = (arr: string[]) => arr.map((d) => d || " ").join("").trimEnd();

  const setAt = (i: number, d: string) => {
    const arr = digits.slice();
    arr[i] = d;
    const next = join(arr).slice(0, length);
    onChange(next);
    if (new RegExp(`^\\d{${length}}$`).test(next)) onComplete?.(next);
  };

  const fill = (raw: string, start: number) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) return;
    const arr = digits.slice();
    for (let k = 0; k < clean.length && start + k < length; k++) arr[start + k] = clean[k];
    const next = join(arr);
    onChange(next);
    const focusIdx = Math.min(length - 1, start + clean.length);
    refs.current[focusIdx]?.focus();
    if (new RegExp(`^\\d{${length}}$`).test(next)) onComplete?.(next);
  };

  return (
    <div className={cn("otp", status === "error" && "is-error", status === "success" && "is-success")} role="group">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={cn("otp-cell max-[400px]:!w-11 max-[400px]:!h-14", d && "is-filled")}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={length}
          value={d}
          disabled={disabled}
          aria-label={f(t.auth.otpLabel, { n: i + 1 })}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (v.length > 1) return fill(v, i);
            setAt(i, v);
            if (v && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) {
              refs.current[i - 1]?.focus();
              setAt(i - 1, "");
              e.preventDefault();
            } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            fill(e.clipboardData.getData("text"), i);
          }}
        />
      ))}
    </div>
  );
}
