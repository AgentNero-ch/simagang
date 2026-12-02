"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Btn,
  Field,
  Grid,
  Head,
  Modal,
  Panel,
  StatusChip,
  Td,
} from "@/components/adm-ui";
import { apiFetch } from "@/lib/api";

type StatusKonversiMode = "otomatis" | "buka" | "tutup";

type PeriodeItem = {
  id_periode: number;
  nama_periode: string;
  tgl_pembukaan: string;
  tgl_penutupan: string;
  batas_pengajuan_konversi: string;
  tgl_pembukaan_fmt: string;
  tgl_penutupan_fmt: string;
  batas_pengajuan_konversi_fmt: string;
  is_aktif: boolean;
  status_konversi: StatusKonversiMode;
  sisa_hari_konversi: number;
  konversi_terbuka: boolean;
  alasan_konversi_tutup: string | null;
  jumlah_konversi?: number;
  jumlah_surat?: number;
};

type FormState = {
  nama_periode: string;
  tgl_pembukaan: string;
  batas_pengajuan_konversi: string;
  tgl_penutupan: string;
  status_konversi: StatusKonversiMode;
  is_aktif: boolean;
  buat_pengumuman: boolean;
};

const todayIso = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date()
  );

const addDaysIso = (baseIso: string, days: number) => {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
};

const emptyForm = (): FormState => {
  const today = todayIso();
  return {
    nama_periode: "",
    tgl_pembukaan: today,
    batas_pengajuan_konversi: addDaysIso(today, 30),
    tgl_penutupan: addDaysIso(today, 90),
    status_konversi: "otomatis",
    is_aktif: true,
    buat_pengumuman: true,
  };
};

const modeLabel: Record<StatusKonversiMode, string> = {
  otomatis: "Sesuai Jadwal",
  buka: "Dibuka",
  tutup: "Ditutup",
};

export default function AdminPeriodePage() {
  const [activePeriode, setActivePeriode] = useState<PeriodeItem | null>(null);
  const [items, setItems] = useState<PeriodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  const [modal, setModal] = useState<null | "create" | "edit">(null);
  const [editing, setEditing] = useState<PeriodeItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<PeriodeItem | null>(null);
  const [deleteErr, setDeleteErr] = useState("");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{
        periode: PeriodeItem | null;
        items: PeriodeItem[];
      }>("/api/periode");
      setActivePeriode(res.periode);
      setItems(res.items ?? []);
    } catch (e) {
      setBanner({
        tone: "err",
        text:
          e instanceof Error
            ? e.message
            : "Gagal memuat daftar periode magang.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setForm(emptyForm());
    setEditing(null);
    setFormErr("");
    setModal("create");
  };

  const openEdit = (p: PeriodeItem) => {
    setForm({
      nama_periode: p.nama_periode,
      tgl_pembukaan: p.tgl_pembukaan,
      batas_pengajuan_konversi: p.batas_pengajuan_konversi,
      tgl_penutupan: p.tgl_penutupan,
      status_konversi: p.status_konversi,
      is_aktif: p.is_aktif,
      buat_pengumuman: false,
    });
    setEditing(p);
    setFormErr("");
    setModal("edit");
  };

  const closeModal = () => {
    setModal(null);
    setEditing(null);
    setFormErr("");
  };

  const setField =
    <K extends keyof FormState>(k: K) =>
    (v: FormState[K]) => {
      setForm((prev) => ({ ...prev, [k]: v }));
      setFormErr("");
    };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.nama_periode.trim()) {
      return setFormErr("Nama periode wajib diisi.");
    }
    if (
      !form.tgl_pembukaan ||
      !form.batas_pengajuan_konversi ||
      !form.tgl_penutupan
    ) {
      return setFormErr("Semua tanggal jadwal periode wajib diisi.");
    }
    if (form.batas_pengajuan_konversi < form.tgl_pembukaan) {
      return setFormErr(
        "Batas pengajuan konversi tidak boleh lebih awal dari tanggal pembukaan."
      );
    }
    if (form.tgl_penutupan < form.tgl_pembukaan) {
      return setFormErr(
        "Tanggal penutupan periode tidak boleh lebih awal dari tanggal pembukaan."
      );
    }

    setSaving(true);
    setFormErr("");
    try {
      if (modal === "create") {
        await apiFetch("/api/periode", {
          method: "POST",
          body: JSON.stringify({
            nama_periode: form.nama_periode.trim(),
            tgl_pembukaan: form.tgl_pembukaan,
            tgl_penutupan: form.tgl_penutupan,
            batas_pengajuan_konversi: form.batas_pengajuan_konversi,
            status_konversi: form.status_konversi,
            is_aktif: form.is_aktif,
            buat_pengumuman: form.buat_pengumuman,
          }),
        });
        setBanner({
          tone: "ok",
          text: `Periode baru ${form.nama_periode.trim()} berhasil ditambahkan${form.buat_pengumuman ? " beserta pengumumannya" : ""}.`,
        });
      } else if (editing) {
        await apiFetch(`/api/periode/${editing.id_periode}`, {
          method: "PATCH",
          body: JSON.stringify({
            nama_periode: form.nama_periode.trim(),
            tgl_pembukaan: form.tgl_pembukaan,
            tgl_penutupan: form.tgl_penutupan,
            batas_pengajuan_konversi: form.batas_pengajuan_konversi,
            status_konversi: form.status_konversi,
            is_aktif: form.is_aktif,
          }),
        });
        setBanner({
          tone: "ok",
          text: `Jadwal periode ${form.nama_periode.trim()} berhasil diperbarui.`,
        });
      }
      await load();
      closeModal();
    } catch (err) {
      setFormErr(
        err instanceof Error ? err.message : "Gagal menyimpan data periode."
      );
    } finally {
      setSaving(false);
    }
  };

  const quickUpdate = async (
    p: PeriodeItem,
    patch: Partial<{ status_konversi: StatusKonversiMode; is_aktif: boolean }>,
    msg: string
  ) => {
    setTogglingId(p.id_periode);
    setBanner(null);
    try {
      await apiFetch(`/api/periode/${p.id_periode}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      await load();
      setBanner({ tone: "ok", text: msg });
    } catch (err) {
      setBanner({
        tone: "err",
        text: err instanceof Error ? err.message : "Gagal memperbarui periode.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteErr("");
    try {
      await apiFetch(`/api/periode/${deleting.id_periode}`, {
        method: "DELETE",
      });
      setBanner({
        tone: "ok",
        text: `Periode ${deleting.nama_periode} berhasil dihapus.`,
      });
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleteErr(
        err instanceof Error ? err.message : "Gagal menghapus periode."
      );
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <Head
          pill="PENGATURAN AKADEMIK"
          title="Periode & Jadwal Konversi Magang"
          desc="Kelola periode semester aktif, kontrol buka-tutup pengajuan konversi SKS, serta jadwalkan pembukaan periode magang berikutnya."
        />
        <Btn className="mb-6 !px-5 !py-2.5" onClick={openCreate}>
          <Plus size={14} /> Buka Periode Baru
        </Btn>
      </div>

      {banner && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-xs font-semibold ${
            banner.tone === "ok"
              ? "border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A]"
              : "border-[#F6C9C9] bg-[#FDECEC] text-[#C53030]"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* KONTROL PERIODE AKTIF */}
      <Panel className="mb-7">
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-[#F5F7FA]" />
        ) : activePeriode ? (
          <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 border-b border-[#E4EAF1] pb-5 sm:flex-row sm:items-start">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
                  <CalendarDays size={19} />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#315780]">
                      PERIODE AKTIF SAAT INI
                    </span>
                    <StatusChip tone="blue">Aktif</StatusChip>
                    <StatusChip
                      tone={activePeriode.konversi_terbuka ? "green" : "red"}
                    >
                      {activePeriode.konversi_terbuka ? (
                        <span className="inline-flex items-center gap-1">
                          <LockOpen size={11} /> Konversi Dibuka
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Lock size={11} /> Konversi Ditutup
                        </span>
                      )}
                    </StatusChip>
                    {activePeriode.status_konversi === "otomatis" && (
                      <StatusChip tone="gray">Sesuai Jadwal</StatusChip>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-xl font-extrabold text-black">
                    {activePeriode.nama_periode}
                  </h2>
                  <p className="mt-1 text-xs text-[#718096]">
                    Periode Magang:{" "}
                    <b className="text-[#263B5B]">
                      {activePeriode.tgl_pembukaan_fmt} –{" "}
                      {activePeriode.tgl_penutupan_fmt}
                    </b>{" "}
                    · Batas Pengajuan Konversi:{" "}
                    <b className="text-[#263B5B]">
                      {activePeriode.batas_pengajuan_konversi_fmt}
                    </b>
                  </p>
                </div>
              </div>
              <Btn variant="outline" onClick={() => openEdit(activePeriode)}>
                <Pencil size={12} /> Ubah Jadwal
              </Btn>
            </div>

            {!activePeriode.konversi_terbuka &&
              activePeriode.alasan_konversi_tutup && (
                <div className="rounded-xl border border-[#F6C9C9] bg-[#FDECEC] px-4 py-3 text-xs text-[#9B2C2C]">
                  <b>Status Saat Ini Tertutup:</b>{" "}
                  {activePeriode.alasan_konversi_tutup}
                </div>
              )}

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-extrabold text-[#263B5B]">
                  Pengaturan Akses Pengajuan Konversi
                </p>
                <p className="mt-0.5 text-[11px] text-[#718096]">
                  Pengajuan Surat Rekomendasi tetap tersedia kapan saja; pengaturan ini hanya berlaku untuk pengajuan Konversi SKS.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["otomatis", "Sesuai Jadwal"],
                    ["buka", "Buka Sekarang"],
                    ["tutup", "Tutup Sementara"],
                  ] as const
                ).map(([mode, lbl]) => {
                  const selected = activePeriode.status_konversi === mode;
                  return (
                    <Btn
                      key={mode}
                      variant={
                        selected
                          ? mode === "tutup"
                            ? "danger"
                            : "primary"
                          : "outline"
                      }
                      disabled={togglingId === activePeriode.id_periode}
                      onClick={() =>
                        quickUpdate(
                          activePeriode,
                          { status_konversi: mode },
                          `Status pengajuan konversi periode ${activePeriode.nama_periode} berhasil diperbarui.`
                        )
                      }
                    >
                      {lbl}
                    </Btn>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center">
            <p className="text-sm font-bold text-black">
              Belum Ada Periode Magang Aktif
            </p>
            <p className="mt-1 text-xs text-[#718096]">
              Klik &ldquo;Buka Periode Baru&rdquo; untuk membuat jadwal periode
              semester pertama.
            </p>
          </div>
        )}
      </Panel>

      {/* TABEL DAFTAR PERIODE */}
      <h2 className="mb-3 text-lg font-extrabold text-black">
        Riwayat & Daftar Periode ({items.length})
      </h2>
      <Grid
        head={[
          "PERIODE",
          "RENTANG PERIODE",
          "BATAS KONVERSI",
          "STATUS KONVERSI",
          "PENGAJUAN",
          "TINDAKAN",
        ]}
        min={880}
      >
        {items.map((p) => (
          <tr key={p.id_periode}>
            <Td>
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-extrabold text-black">
                  {p.nama_periode}
                </span>
                {p.is_aktif && <StatusChip tone="blue">Aktif</StatusChip>}
              </div>
              <p className="mt-1 text-[10px] text-[#718096]">
                {p.status_konversi === "otomatis"
                  ? "Sesuai jadwal"
                  : modeLabel[p.status_konversi]}
              </p>
            </Td>
            <Td className="text-[11px] text-[#4A5568]">
              {p.tgl_pembukaan_fmt} – {p.tgl_penutupan_fmt}
            </Td>
            <Td className="text-[11px] font-bold text-[#263B5B]">
              {p.batas_pengajuan_konversi_fmt}
            </Td>
            <Td>
              <StatusChip tone={p.konversi_terbuka ? "green" : "red"}>
                {p.konversi_terbuka ? "Dibuka" : "Ditutup"}
              </StatusChip>
            </Td>
            <Td className="text-[11px] text-[#4A5568]">
              Konversi: <b>{p.jumlah_konversi ?? 0}</b>
              <br />
              Surat: <b>{p.jumlah_surat ?? 0}</b>
            </Td>
            <Td>
              <div className="flex flex-wrap gap-2">
                {!p.is_aktif && (
                  <Btn
                    variant="ok"
                    className="!px-3 !py-1.5"
                    disabled={togglingId === p.id_periode}
                    onClick={() =>
                      quickUpdate(
                        p,
                        { is_aktif: true },
                        `Periode ${p.nama_periode} diaktifkan. Mahasiswa periode sebelumnya kini dapat mengajukan magang baru jika memenuhi syarat.`
                      )
                    }
                  >
                    <CheckCircle2 size={11} /> Aktifkan
                  </Btn>
                )}
                <Btn
                  variant="outline"
                  className="!px-3 !py-1.5"
                  onClick={() => openEdit(p)}
                >
                  <Pencil size={11} /> Ubah
                </Btn>
                {!p.is_aktif && (
                  <Btn
                    variant="no"
                    className="!px-3 !py-1.5"
                    onClick={() => {
                      setDeleteErr("");
                      setDeleting(p);
                    }}
                  >
                    <Trash2 size={11} /> Hapus
                  </Btn>
                )}
              </div>
            </Td>
          </tr>
        ))}
        {items.length === 0 && (
          <tr>
            <td
              colSpan={6}
              className="px-5 py-10 text-center text-xs text-[#718096]"
            >
              Belum ada periode magang terdaftar.
            </td>
          </tr>
        )}
      </Grid>

      {/* MODAL CREATE / EDIT PERIODE */}
      <Modal
        open={modal !== null}
        onClose={closeModal}
        title={
          modal === "create"
            ? "Buka Periode Magang Baru"
            : `Ubah Periode ${editing?.nama_periode ?? ""}`
        }
        wide
      >
        <form onSubmit={submitForm} className="space-y-4">
          {formErr && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {formErr}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Nama Periode"
              value={form.nama_periode}
              onChange={setField("nama_periode")}
              placeholder="Contoh: ATA 2026/2027"
            />
            <label className="block">
              <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                Status Pengajuan Konversi
              </span>
              <select
                value={form.status_konversi}
                onChange={(e) =>
                  setField("status_konversi")(
                    e.target.value as StatusKonversiMode
                  )
                }
                className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-xs text-[#263B5B] outline-none focus:border-[#6F91B8]"
              >
                <option value="otomatis">
                  Sesuai Jadwal (mengikuti tanggal pembukaan & batas konversi)
                </option>
                <option value="buka">
                  Buka Sekarang (tetap terbuka di luar batas tanggal)
                </option>
                <option value="tutup">Tutup Sementara</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Tanggal Pembukaan"
              type="date"
              value={form.tgl_pembukaan}
              onChange={setField("tgl_pembukaan")}
            />
            <Field
              label="Batas Pengajuan Konversi"
              type="date"
              value={form.batas_pengajuan_konversi}
              onChange={setField("batas_pengajuan_konversi")}
            />
            <Field
              label="Tanggal Penutupan Periode"
              type="date"
              value={form.tgl_penutupan}
              onChange={setField("tgl_penutupan")}
            />
          </div>

          {modal === "create" && (
            <div className="space-y-2.5 rounded-2xl border border-[#E4EAF1] bg-[#F8FAFC] p-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#263B5B]">
                <input
                  type="checkbox"
                  checked={form.is_aktif}
                  onChange={(e) => setField("is_aktif")(e.target.checked)}
                  className="accent-[#315780]"
                />
                Langsung jadikan sebagai periode aktif sekarang
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#263B5B]">
                <input
                  type="checkbox"
                  checked={form.buat_pengumuman}
                  onChange={(e) =>
                    setField("buat_pengumuman")(e.target.checked)
                  }
                  className="accent-[#315780]"
                />
                Sekaligus terbitkan pengumuman jadwal konversi untuk mahasiswa
              </label>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Btn variant="outline" onClick={closeModal}>
              Batal
            </Btn>
            <Btn type="submit" disabled={saving}>
              {saving
                ? "Menyimpan..."
                : modal === "create"
                ? "Simpan & Buka Periode"
                : "Simpan Perubahan"}
            </Btn>
          </div>
        </form>
      </Modal>

      {/* MODAL KONFIRMASI HAPUS */}
      <Modal
        open={!!deleting}
        onClose={() => {
          setDeleting(null);
          setDeleteErr("");
        }}
        title="Hapus Periode Magang"
      >
        {deleting && (
          <div className="space-y-4">
            {deleteErr && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">
                {deleteErr}
              </p>
            )}
            <p className="text-sm leading-6 text-[#4A5568]">
              Yakin ingin menghapus periode <b>{deleting.nama_periode}</b>?
              Periode yang sudah memiliki pengajuan mahasiswa tidak dapat
              dihapus.
            </p>
            <div className="flex justify-end gap-3">
              <Btn
                variant="outline"
                onClick={() => {
                  setDeleting(null);
                  setDeleteErr("");
                }}
              >
                Batal
              </Btn>
              <Btn variant="danger" onClick={confirmDelete}>
                <Trash2 size={12} /> Ya, Hapus
              </Btn>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
