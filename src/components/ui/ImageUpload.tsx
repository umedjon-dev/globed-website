"use client";

import { RotateCw, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Spinner } from "@/components/ui";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type CropKind = "avatar" | "banner" | "cover" | "logo";

const KIND: Record<CropKind, { aspect: number; round: boolean; out: [number, number]; min: [number, number]; mime: string; ext: string }> = {
  avatar: { aspect: 1, round: true, out: [512, 512], min: [256, 256], mime: "image/png", ext: "png" },
  logo: { aspect: 1, round: false, out: [512, 512], min: [128, 128], mime: "image/png", ext: "png" },
  banner: { aspect: 3, round: false, out: [1500, 500], min: [900, 300], mime: "image/jpeg", ext: "jpg" },
  cover: { aspect: 3 / 4, round: false, out: [600, 800], min: [300, 400], mime: "image/jpeg", ext: "jpg" },
};

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("read"));
    };
    img.src = url;
  });
}

/** Type / size / dimension checks. Resolves to an error message or null. */
export async function validateImage(
  file: File,
  kind: CropKind,
  msgs: { badType: string; tooBig: string; tooSmall: string; readError: string },
  f: (s: string, v: Record<string, string | number>) => string
): Promise<{ error: string | null; img?: HTMLImageElement }> {
  if (!IMAGE_TYPES.includes(file.type)) return { error: msgs.badType };
  if (file.size > MAX_IMAGE_BYTES) return { error: msgs.tooBig };
  try {
    const img = await loadImage(file);
    const [w, h] = KIND[kind].min;
    if (img.naturalWidth < w || img.naturalHeight < h) return { error: f(msgs.tooSmall, { w, h }) };
    return { error: null, img };
  } catch {
    return { error: msgs.readError };
  }
}

/* ------------------------------------------------------------------ Cropper */
const INSET = 0.08;

function Cropper({
  img,
  kind,
  onCancel,
  onDone,
}: {
  img: HTMLImageElement;
  kind: CropKind;
  onCancel: () => void;
  onDone: (blob: Blob, filename: string) => Promise<void>;
}) {
  const { t } = useT();
  const k = KIND[kind];
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [boxW, setBoxW] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    setBoxW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const boxH = boxW / k.aspect;
  const cropW = boxW * (1 - 2 * INSET);
  const cropH = boxH * (1 - 2 * INSET);
  const rotated = rot % 180 !== 0;
  const iw = rotated ? img.naturalHeight : img.naturalWidth;
  const ih = rotated ? img.naturalWidth : img.naturalHeight;
  const base = Math.max(cropW / iw, cropH / ih) || 0;
  const scale = base * zoom;

  const clamp = useCallback(
    (p: { x: number; y: number }) => {
      const mx = Math.max(0, (iw * scale - cropW) / 2);
      const my = Math.max(0, (ih * scale - cropH) / 2);
      return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
    },
    [iw, ih, scale, cropW, cropH]
  );
  const shown = clamp(pos);

  const apply = async () => {
    const [ow, oh] = k.out;
    const canvas = document.createElement("canvas");
    canvas.width = ow;
    canvas.height = oh;
    const ctx = canvas.getContext("2d");
    if (!ctx || cropW === 0) return;
    const r = ow / cropW;
    if (k.mime === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, ow, oh);
    }
    ctx.translate(ow / 2 + shown.x * r, oh / 2 + shown.y * r);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(scale * r, scale * r);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, k.mime, 0.9));
    if (!blob) return;
    setBusy(true);
    try {
      await onDone(blob, `${kind}.${k.ext}`);
    } catch {
      /* the caller already reported the error; keep the dialog open */
    } finally {
      setBusy(false);
    }
  };

  const title = kind === "banner" ? t.ui.upload.cropBanner : kind === "cover" ? t.ui.upload.cropCover : t.ui.upload.cropAvatar;

  return (
    <Modal open onClose={() => !busy && onCancel()} label={title} className={cn(kind === "banner" && "modal--lg")}>
      <div className="grid gap-4">
        <h2 className="t-h3">{title}</h2>
        <div
          ref={boxRef}
          className="relative w-full overflow-hidden rounded-[12px] bg-[#111] touch-none cursor-grab active:cursor-grabbing select-none mx-auto"
          style={{ aspectRatio: String(k.aspect), maxWidth: kind === "cover" ? 300 : kind === "banner" ? "100%" : 360 }}
          tabIndex={0}
          role="application"
          aria-label={t.ui.upload.dragHint}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, px: shown.x, py: shown.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            setPos(clamp({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 30 : 8;
            const m: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
            const v = m[e.key];
            if (v) {
              e.preventDefault();
              setPos(clamp({ x: shown.x + v[0], y: shown.y + v[1] }));
            }
          }}
        >
          {boxW > 0 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={img.src}
              alt=""
              draggable={false}
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
              style={{
                width: img.naturalWidth,
                height: img.naturalHeight,
                transform: `translate(-50%, -50%) translate(${shown.x}px, ${shown.y}px) rotate(${rot}deg) scale(${scale})`,
              }}
            />
          )}
          <div
            className="absolute pointer-events-none"
            style={{
              inset: `${INSET * 100}%`,
              borderRadius: k.round ? "50%" : 8,
              boxShadow: "0 0 0 9999px rgba(0,0,0,.55)",
              outline: "1.5px solid rgba(255,255,255,.9)",
            }}
          />
        </div>
        <div className="cropper-tools">
          <label className="flex-1 flex items-center gap-3 min-w-0">
            <span className="t-small sec2 shrink-0">{t.ui.upload.zoom}</span>
            <input
              type="range"
              className="range flex-1 min-w-0"
              min={100}
              max={220}
              value={Math.round(zoom * 100)}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              style={{ ["--fill" as string]: `${((zoom * 100 - 100) / 120) * 100}%` }}
            />
            <span className="mono text-[12px] w-10 text-right">{Math.round(zoom * 100)}%</span>
          </label>
          <button
            type="button"
            className="btn-chunky btn-chunky--secondary btn-chunky--icon btn-chunky--sm"
            aria-label={t.ui.upload.rotate}
            onClick={() => {
              setRot((r) => (r + 90) % 360);
              setPos({ x: 0, y: 0 });
            }}
          >
            <RotateCw strokeWidth={1.9} />
          </button>
        </div>
        <div className="modal__foot !mt-0">
          <button type="button" className="btn-chunky btn-chunky--ghost" onClick={onCancel} disabled={busy}>
            {t.common.cancel}
          </button>
          <button type="button" className="btn-chunky btn-chunky--primary" onClick={() => void apply()} disabled={busy} aria-busy={busy}>
            {busy && <Spinner />}
            {busy ? t.ui.upload.uploading : t.ui.upload.apply}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ ImagePicker */
/**
 * Dropzone (or custom trigger) → validation → crop dialog → `onUpload(blob)`.
 * Pass `children` to render a custom trigger button instead of the dropzone; it receives `open()`.
 */
export function ImagePicker({
  kind,
  onUpload,
  children,
  className,
  compact,
}: {
  kind: CropKind;
  /** Throw to keep the crop dialog open (e.g. after showing an error toast). */
  onUpload: (blob: Blob, filename: string) => Promise<void>;
  children?: (open: () => void) => React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const { t, f } = useT();
  const u = t.ui.upload;
  const [inputEl, setInputEl] = useState<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const res = await validateImage(file, kind, u, f);
    if (res.error || !res.img) setError(res.error ?? u.readError);
    else setImg(res.img);
  };
  const open = () => inputEl?.click();
  const close = () => {
    if (img) URL.revokeObjectURL(img.src);
    setImg(null);
  };

  return (
    <div className={cn("grid gap-2 min-w-0", className)}>
      <input
        ref={setInputEl}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {children ? (
        children(open)
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={cn("dropzone", over && "is-dragover", error && "is-error", compact && "!py-4")}
          onClick={open}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              open();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void take(e.dataTransfer.files?.[0]);
          }}
        >
          <span className="dropzone__icon">
            <Upload aria-hidden="true" />
          </span>
          <span className="t-small font-semibold">
            {u.drop} <u>{u.choose}</u>
          </span>
          <span className="t-caption">{u.formats}</span>
        </div>
      )}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
      {img && (
        <Cropper
          img={img}
          kind={kind}
          onCancel={close}
          onDone={async (blob, name) => {
            await onUpload(blob, name);
            close();
          }}
        />
      )}
    </div>
  );
}
