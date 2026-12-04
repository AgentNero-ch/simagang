"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { ArrowLeft, Bell, X } from "lucide-react";
import { useEffect } from "react";

export const A = { primary: "#4A6B91", navy: "#263B5B" };
export type Chip = "green" | "amber" | "red" | "blue" | "gray";

const chipCls: Record<Chip, string> = {
  green: "border-[#BFE3CC] bg-[#E3F3EA] text-[#2F855A]",
  amber: "border-[#F5DDA0] bg-[#FFF3D6] text-[#C98A1B]",
  red: "border-[#F6C9C9] bg-[#FDECEC] text-[#D14343]",
  blue: "border-[#C9D9EA] bg-[#EAF1F8] text-[#315780]",
  gray: "border-[#DCE5EF] bg-[#F5F7FA] text-[#718096]",
};
export const chipOf = (s: string): Chip => (/disetujui|dikonversi|diterima|selesai/i.test(s) ? "green" : /menunggu|diproses/i.test(s) ? "amber" : /revisi|tolak/i.test(s) ? "red" : "gray");

export function StatusChip({ tone, children }: { tone: Chip; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-[10px] font-semibold ${chipCls[tone]}`}>{children}</span>;
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="inline-block text-xs font-semibold text-[#315780]">{children}</span>;
}

export function Head({ pill, title, desc }: { pill: string; title: string; desc?: string }) {
  return (
    <div className="mb-6">
      <Pill>{pill}</Pill>
      <h1 className="font-editorial mt-2 text-2xl font-semibold leading-tight text-[#263B5B] sm:text-[32px]">{title}</h1>
      {desc && <p className="mt-1.5 text-sm leading-6 text-[#4A5568]">{desc}</p>}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(38,59,91,0.04)] ${className}`}>{children}</div>;
}

export function Notice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F0E3BC] bg-[#FBF4E0] px-5 py-4">
      <Bell size={16} className="mt-0.5 text-[#8A6D3B]" />
      <div><p className="text-[10px] font-bold tracking-wider text-[#B7791F]">{label}</p><p className="mt-1 text-xs text-black">{children}</p></div>
    </div>
  );
}

export function Btn({ children, variant = "primary", href, onClick, disabled, className = "", type = "button" }: { children: ReactNode; variant?: "primary" | "outline" | "danger" | "ok" | "no"; href?: string; onClick?: () => void; disabled?: boolean; className?: string; type?: "button" | "submit" }) {
  const base = "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const v = {
    primary: "bg-[#4A6B91] text-white hover:bg-[#3E5C80]",
    outline: "border border-[#DCE5EF] bg-white text-[#263B5B] hover:bg-[#F5F8FC]",
    danger: "border border-[#F6C9C9] bg-[#FDECEC] text-[#D14343] hover:bg-[#FBDCDC]",
    ok: "border border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A] hover:bg-[#DCF0E5]",
    no: "border border-[#F6C9C9] bg-[#FDECEC] text-[#D14343] hover:bg-[#FBDCDC]",
  }[variant];
  const cls = `${base} ${v} ${className}`;
  return href ? <Link href={href} className={cls}>{children}</Link> : <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

export function Tabs<T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)} className={`rounded-full border px-4 py-1.5 text-[10px] font-semibold transition ${value === t.key ? "border-[#4A6489] bg-[#4A6489] text-white" : "border-[#DCE5EF] bg-white text-[#91A0B2] hover:text-[#263B5B]"}`}>{t.label}</button>
      ))}
    </div>
  );
}

/** Tabel berbingkai garis seperti di desain. */
export function Grid({ head, children, min = 720 }: { head: string[]; children: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E4EAF1] bg-white">
      <table className="w-full border-collapse text-left text-xs" style={{ minWidth: min }}>
        <thead><tr className="bg-[#F5F7FA]">{head.map((h) => <th key={h} className="border-b border-r border-[#E4EAF1] px-5 py-3.5 text-[10px] font-semibold tracking-wider text-[#718096] last:border-r-0">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className = "", colSpan }: { children: ReactNode; className?: string; colSpan?: number }) => (
  <td colSpan={colSpan} className={`border-b border-r border-[#E4EAF1] px-5 py-4 align-middle last:border-r-0 ${className}`}>{children}</td>
);

export function Person({ nama, npm, extra }: { nama: string; npm: string; extra?: ReactNode }) {
  return <div><p className="text-sm font-semibold text-[#263B5B]">{nama}</p><p className="text-xs tabular-nums text-[#718096]">{npm}</p>{extra}</div>;
}

export function Back({ href }: { href: string }) {
  return <Link href={href} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-[#718096] hover:text-[#263B5B]"><ArrowLeft size={14} />Kembali</Link>;
}

const lbl = "mb-1.5 block text-xs font-semibold text-[#263B5B]";
const inp = "w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-sm text-[#263B5B] outline-none placeholder:text-[#A8B4C2] read-only:bg-white focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10";
export function Field({ label, value, onChange, placeholder, readOnly, type = "text", hint, className = "" }: { label: string; value?: string; onChange?: (v: string) => void; placeholder?: string; readOnly?: boolean; type?: string; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={lbl}>{label}</span>
      <input type={type} value={value} readOnly={readOnly} placeholder={placeholder} onChange={(e) => onChange?.(e.target.value)} className={inp} />
      {hint && <span className="mt-1.5 block text-[10px] text-[#91A0B2]">{hint}</span>}
    </label>
  );
}
export function Area({ label, value, onChange, placeholder, readOnly, rows = 3, className = "" }: { label: string; value?: string; onChange?: (v: string) => void; placeholder?: string; readOnly?: boolean; rows?: number; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={lbl}>{label}</span>
      <textarea rows={rows} value={value} readOnly={readOnly} placeholder={placeholder} onChange={(e) => onChange?.(e.target.value)} className={`${inp} ${readOnly ? "bg-[#F5F8FC]" : ""}`} />
    </label>
  );
}
export function Pick({ label, options, value, onChange, className = "" }: { label: string; options: string[]; value?: string; onChange?: (v: string) => void; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={lbl}>{label}</span>
      <select value={value} onChange={(e) => onChange?.(e.target.value)} className={inp}>{options.map((o) => <option key={o}>{o}</option>)}</select>
    </label>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B45]/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" className={`max-h-[90vh] w-full overflow-y-auto rounded-3xl bg-white shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E4EAF1] px-6 py-4">
          <h2 className="text-base font-extrabold text-[#263B5B]">{title}</h2>
          <button onClick={onClose} aria-label="Tutup" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F7FA] text-[#718096] hover:bg-[#EAF1F8]"><X size={16} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}