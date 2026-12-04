"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { Check, Clock3 } from "lucide-react";

/** Tombol utama biru tua (sesuai desain User). */
export function NavyBtn({ children, onClick, href, disabled, type = "button", className = "" }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; type?: "button" | "submit"; className?: string }) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-xl bg-[#314563] px-6 py-3.5 text-xs sm:text-[13px] font-bold tracking-wide text-white transition hover:bg-[#263B5B] disabled:cursor-not-allowed disabled:bg-[#9FA8B6] ${className}`;
  return href ? <Link href={href} className={cls}>{children}</Link> : <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

export function GhostBtn({ children, onClick, disabled, className = "" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return <button type="button" onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE5EF] bg-white px-5 py-3 text-xs sm:text-[13px] font-semibold text-[#315780] transition hover:bg-[#EAF1F8] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}>{children}</button>;
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="inline-block text-xs font-semibold text-[#315780]">{children}</span>;
}

export function PageHead({ pill, title, desc, icon }: { pill: string; title: string; desc: string; icon?: ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-4">
      {icon && <div className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E4ECF5] text-[#315780]">{icon}</div>}
      <div>
        <Pill>{pill}</Pill>
        <h1 className="font-editorial mt-1.5 text-2xl font-semibold leading-tight text-[#263B5B] sm:text-[32px]">{title}</h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-[#4A5568]">{desc}</p>
      </div>
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)] sm:p-7 ${className}`}>{children}</div>;
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-5 mt-2 border-b border-[#E4EAF1] pb-3">
      <h2 className="font-editorial text-lg font-semibold text-[#263B5B] sm:text-xl">{children}</h2>
      {hint && <p className="mt-1 text-xs text-[#718096]">{hint}</p>}
    </div>
  );
}

const labelCls = "mb-1.5 block text-xs font-semibold text-[#263B5B]";
const inputCls = "w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-sm text-[#263B5B] outline-none transition placeholder:text-[#A8B4C2] read-only:bg-[#F5F8FC] focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10";
const Req = ({ show }: { show?: boolean }) => (show ? <span className="text-red-500"> *</span> : null);

export function TextField({ label, value, onChange, placeholder, readOnly, required, hint, type = "text", className = "", plain = false }: { label: string; value?: string; onChange?: (v: string) => void; placeholder?: string; readOnly?: boolean; required?: boolean; hint?: string; type?: string; className?: string; plain?: boolean }) {
  return (
    <label className={`block ${className}`}>
      <span className={plain ? "mb-2 block text-xs font-semibold text-[#263B5B]" : labelCls}>{label}<Req show={required} /></span>
      <input type={type} value={value} readOnly={readOnly} placeholder={placeholder} onChange={(e) => onChange?.(e.target.value)} className={inputCls} />
      {hint && <span className="mt-1.5 block text-[10px] text-[#91A0B2]">{hint}</span>}
    </label>
  );
}

export function AreaField({ label, value, onChange, placeholder, readOnly, required, rows = 3, className = "", plain = false }: { label: string; value?: string; onChange?: (v: string) => void; placeholder?: string; readOnly?: boolean; required?: boolean; rows?: number; className?: string; plain?: boolean }) {
  return (
    <label className={`block ${className}`}>
      <span className={plain ? "mb-2 block text-xs font-semibold text-[#263B5B]" : labelCls}>{label}<Req show={required} /></span>
      <textarea rows={rows} value={value} readOnly={readOnly} placeholder={placeholder} onChange={(e) => onChange?.(e.target.value)} className={inputCls} />
    </label>
  );
}

export function SelectField({ label, options, placeholder, value, onChange, required, hint, className = "" }: { label: string; options: string[]; placeholder: string; value?: string; onChange?: (v: string) => void; required?: boolean; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-xs font-semibold text-[#263B5B]">{label}<Req show={required} /></span>
      <select value={value ?? ""} onChange={(e) => onChange?.(e.target.value)} className={`${inputCls} ${value ? "" : "text-[#A8B4C2]"}`}>
        <option value="" disabled hidden>{placeholder}</option>
        {options.map((o) => <option key={o} value={o} className="text-[#263B5B]">{o}</option>)}
      </select>
      {hint && <span className="mt-1.5 block text-[10px] text-[#91A0B2]">{hint}</span>}
    </label>
  );
}

/** Tracker status: Diajukan → Diverifikasi Admin → Surat Terbit → Email Terkirim */
export function Tracker({ steps, done }: { steps: string[]; done: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-3">
      {steps.map((s, i) => {
        const isDone = i < done;
        const isCurrent = i === done;
        return (
          <li key={s} className="flex items-center gap-2">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${isDone ? "bg-emerald-500" : isCurrent ? "bg-amber-500" : "bg-[#CBD5E1]"}`}>
              {isDone ? <Check size={13} /> : isCurrent ? <Clock3 size={13} /> : <span className="text-[10px]">{i + 1}</span>}
            </span>
            <span className={`text-[11px] font-semibold ${isDone ? "text-emerald-600" : isCurrent ? "text-amber-600" : "text-[#91A0B2]"}`}>{s}</span>
            {i < steps.length - 1 && <span className={`mx-1 hidden h-0.5 w-8 sm:block ${isDone ? "bg-emerald-400" : "bg-[#DCE5EF]"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
