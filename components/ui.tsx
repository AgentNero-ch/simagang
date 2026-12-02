"use client";

import { ReactNode, useEffect } from "react";
import { ArrowLeft, Check, FileText, UploadCloud, X } from "lucide-react";
import Link from "next/link";
import { Tone } from "@/lib/data";

const tones: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-600",
  blue: "bg-brand-soft text-brand",
  gray: "bg-slate-100 text-slate-600",
};

export function Badge({ tone = "blue", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold ${tones[tone]}`}>{children}</span>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-brand-line bg-white p-6 ${className}`}>{children}</div>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold text-[#315780]">{children}</p>;
}

export function PageHeader({ eyebrow, title, desc, action }: { eyebrow?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="font-editorial mt-2 text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        {desc && <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function BackLink({ href, children = "Kembali" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-line px-4 py-2 text-xs font-semibold text-brand transition hover:bg-brand-soft">
      <ArrowLeft size={14} /> {children}
    </Link>
  );
}

type BtnProps = { children: ReactNode; variant?: "primary" | "outline" | "danger" | "ghost"; className?: string; onClick?: () => void; href?: string; type?: "button" | "submit"; disabled?: boolean };
export function Btn({ children, variant = "primary", className = "", href, ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50";
  const v = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    outline: "border border-brand-line bg-white text-brand hover:bg-brand-soft",
    danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
    ghost: "text-brand hover:bg-brand-soft",
  }[variant];
  const cls = `${base} ${v} ${className}`;
  return href ? <Link href={href} className={cls}>{children}</Link> : <button className={cls} {...rest}>{children}</button>;
}

export function Field({ label, placeholder, defaultValue, readOnly, type = "text", required, hint, className = "" }: { label: string; placeholder?: string; defaultValue?: string; readOnly?: boolean; type?: string; required?: boolean; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-ink-muted">{label}{required && " *"}</span>
      <input type={type} placeholder={placeholder} defaultValue={defaultValue} readOnly={readOnly}
        className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-xs text-ink outline-none transition placeholder:text-[#9AA8B8] read-only:bg-brand-tint focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10" />
      {hint && <span className="mt-1.5 block text-[10px] text-ink-faint">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, placeholder, rows = 4 }: { label?: string; placeholder?: string; rows?: number }) {
  return (
    <label className="block">
      {label && <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-ink-muted">{label}</span>}
      <textarea rows={rows} placeholder={placeholder} className="w-full rounded-xl border border-[#DCE5EF] px-4 py-3 text-xs outline-none placeholder:text-[#9AA8B8] focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10" />
    </label>
  );
}

export function Select({ label, options, className = "" }: { label: string; options: string[]; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-ink-muted">{label}</span>
      <select className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-xs text-ink outline-none focus:border-[#6F91B8]">
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

export function Tabs<T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {items.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold transition ${value === t.key ? "bg-brand text-white shadow-sm" : "border border-[#DCE5EF] bg-white text-ink-muted hover:border-[#9BB7D2] hover:text-brand"}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function StatCard({ value, label, desc, icon, href }: { value: ReactNode; label: string; desc: string; icon?: ReactNode; href?: string }) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between">
        <p className="text-4xl font-extrabold text-brand">{value}</p>
        {icon && <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">{icon}</div>}
      </div>
      <p className="mt-3 text-sm font-extrabold">{label}</p>
      <p className="mt-1 flex-1 text-xs text-ink-muted">{desc}</p>
      {href && <Link href={href} className="mt-4 text-xs font-bold text-brand hover:underline">Lihat rincian →</Link>}
    </Card>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brand-line bg-white">
      <table className="w-full min-w-[720px] text-left">
        <thead className="bg-brand-tint">
          <tr>{head.map((h) => <th key={h} className="px-5 py-4 text-[10px] font-bold uppercase tracking-wider text-ink-muted">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-[#EDF1F5] text-xs">{children}</tbody>
      </table>
    </div>
  );
}

export function Person({ nama, npm }: { nama: string; npm: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{nama.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
      <div><p className="font-bold text-ink">{nama}</p><p className="text-[11px] text-ink-faint">{npm}</p></div>
    </div>
  );
}

export function FileRow({ name, meta, action }: { name: string; meta?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-line bg-brand-tint px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <FileText size={18} className="shrink-0 text-brand" />
        <div className="min-w-0"><p className="truncate text-xs font-bold text-ink">{name}</p>{meta && <p className="text-[10px] text-ink-faint">{meta}</p>}</div>
      </div>
      {action}
    </div>
  );
}

export function Dropzone({ title = "Klik untuk mengunggah dokumen", hint = "Format PDF (maksimal 5 MB)", cta = "Pilih File" }: { title?: string; hint?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#B9CCE0] bg-brand-tint px-6 py-10 text-center">
      <UploadCloud size={30} className="text-brand" />
      <p className="mt-3 text-sm font-bold text-ink">{title}</p>
      <p className="mt-1 text-xs text-ink-muted">{hint}</p>
      <Btn variant="outline" className="mt-4 !py-2.5">{cta}</Btn>
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B45]/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E8EDF3] px-6 py-5">
          <h2 className="text-base font-extrabold text-brand">{title}</h2>
          <button onClick={onClose} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F7FA] text-ink-muted hover:bg-brand-soft"><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2 overflow-x-auto pb-2">
      {steps.map((s, i) => {
        const done = i < current, active = i === current;
        return (
          <li key={s} className="flex shrink-0 items-center gap-2">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-500 text-white" : active ? "bg-brand text-white" : "bg-brand-soft text-ink-muted"}`}>
              {done ? <Check size={15} /> : i + 1}
            </span>
            <span className={`text-xs font-semibold ${active ? "text-brand" : "text-ink-muted"}`}>{s}</span>
            {i < steps.length - 1 && <span className="mx-2 h-px w-8 bg-brand-line" />}
          </li>
        );
      })}
    </ol>
  );
}

export function Empty({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DCE5EF] py-14 text-center">
      <p className="text-sm font-bold text-ink">{title}</p>
      {desc && <p className="mt-2 text-xs text-ink-muted">{desc}</p>}
    </div>
  );
}
