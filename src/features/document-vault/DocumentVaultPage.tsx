import { AlertTriangle, FileWarning, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { MetricCard } from "../../components/MetricCard";
import { Modal } from "../../components/Modal";
import { OutlinedField, openDatePicker, outlinedControlClass } from "../../components/OutlinedField";
import { PageLoadingState } from "../../components/PageLoadingState";
import { useVaultDocuments } from "./hooks/useVaultDocuments";
import type { VaultDocumentApiItem, VaultDocumentFormValues } from "./types";

const emptyForm: VaultDocumentFormValues = {
  name: "",
  type: "other",
  document_number: "",
  issued_date: "",
  expiry_date: "",
  notes: "",
};

const documentTypes: VaultDocumentFormValues["type"][] = [
  "passport",
  "nid",
  "license",
  "visa",
  "insurance",
  "warranty",
  "other",
];

function expiryStatus(expiryDate?: string | null) {
  if (!expiryDate) return { label: "No expiry", style: "bg-slate-50 text-slate-500 ring-slate-200" };
  const days = Math.ceil((new Date(`${expiryDate}T00:00:00`).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", style: "bg-rose-50 text-rose-600 ring-rose-200" };
  if (days <= 30) return { label: `Expires in ${days}d`, style: "bg-amber-50 text-amber-600 ring-amber-200" };
  return { label: "Valid", style: "bg-emerald-50 text-emerald-600 ring-emerald-200" };
}

export default function DocumentVaultPage() {
  const state = useVaultDocuments();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaultDocumentApiItem | null>(null);
  const [form, setForm] = useState<VaultDocumentFormValues>(emptyForm);
  const [saving, setSaving] = useState(false);

  if (state.isLoading) return <PageLoadingState />;

  const expiringSoon = state.documents.filter((d) => {
    if (!d.expiry_date) return false;
    const days = Math.ceil((new Date(`${d.expiry_date}T00:00:00`).getTime() - Date.now()) / 86400000);
    return days <= 30;
  });

  const openNew = () => { setEditing(null); setForm(emptyForm); setIsModalOpen(true); };
  const openEdit = (doc: VaultDocumentApiItem) => {
    setEditing(doc);
    setForm({
      name: doc.name,
      type: doc.type,
      document_number: doc.document_number || "",
      issued_date: doc.issued_date || "",
      expiry_date: doc.expiry_date || "",
      notes: doc.notes || "",
    });
    setIsModalOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // The hook shows any server error; keep the modal open so nothing typed is lost.
      if (await state.save(form, editing)) setIsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (doc: VaultDocumentApiItem) => {
    if (window.confirm(`Delete "${doc.name}"? This cannot be undone.`)) await state.remove(doc.id);
  };

  return (
    <div className="app-management-page space-y-6">
      <div className="app-page-header flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Document Vault</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your passport, NID, licenses, insurance and warranties before they expire.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="app-page-primary-action inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
        >
          <Plus className="h-4 w-4" /> New Document
        </button>
      </div>

      <div className="app-metrics-grid overview-scroll grid gap-3 sm:grid-cols-2">
        <MetricCard title="Total Documents" value={state.documents.length} className="border-blue-100" />
        <MetricCard title="Expiring within 30 days" value={expiringSoon.length} className="border-amber-100" valueClassName={expiringSoon.length ? "text-amber-600" : undefined} />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {state.documents.length === 0 ? (
          <EmptyState title="No documents yet" subtitle="Add a document to start tracking its expiry." icon={ShieldCheck} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {state.documents.map((doc) => {
              const status = expiryStatus(doc.expiry_date);
              return (
                <li key={doc.id} className="flex items-center gap-3 p-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-50">
                    {status.label === "Expired" ? (
                      <FileWarning className="h-4 w-4 text-rose-500" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                  <button type="button" onClick={() => openEdit(doc)} className="flex-1 text-left">
                    <p className="text-sm font-medium text-slate-900">{doc.name}</p>
                    <p className="text-xs capitalize text-slate-500">
                      {doc.type}
                      {doc.document_number ? ` · ${doc.document_number}` : ""}
                      {doc.expiry_date ? ` · expires ${doc.expiry_date}` : ""}
                    </p>
                  </button>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${status.style}`}>
                    {status.label === "Expired" && <AlertTriangle className="h-3 w-3" />} {status.label}
                  </span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(doc)} aria-label="Edit document" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-700">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => void remove(doc)} aria-label="Delete document" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? "Edit Document" : "New Document"}
        footer={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600">
              Cancel
            </button>
            <button form="document-form" type="submit" disabled={saving} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? "Saving..." : "Save Document"}
            </button>
          </>
        }
      >
        <form id="document-form" onSubmit={submit} className="grid items-center gap-4">
          <OutlinedField label="Document name">
            <input
              required
              autoFocus
              maxLength={160}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={outlinedControlClass}
              placeholder="Passport"
            />
          </OutlinedField>
          <div className="grid gap-4 sm:grid-cols-2">
            <OutlinedField label="Type">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as VaultDocumentFormValues["type"] })}
                className={`${outlinedControlClass} capitalize`}
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </OutlinedField>
            <OutlinedField label="Document number">
              <input
                value={form.document_number}
                maxLength={100}
                onChange={(e) => setForm({ ...form, document_number: e.target.value })}
                className={outlinedControlClass}
                placeholder="Optional"
              />
            </OutlinedField>
            <OutlinedField label="Issued date">
              <input
                type="date"
                onClick={openDatePicker}
                value={form.issued_date}
                onChange={(e) => setForm({ ...form, issued_date: e.target.value })}
                className={outlinedControlClass}
              />
            </OutlinedField>
            <OutlinedField label="Expiry date">
              <input
                type="date"
                onClick={openDatePicker}
                value={form.expiry_date}
                onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                className={outlinedControlClass}
              />
            </OutlinedField>
          </div>
          <OutlinedField label="Notes">
            <textarea
              value={form.notes}
              maxLength={2000}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="min-h-24 w-full resize-y border-0 bg-transparent p-0 text-sm outline-none focus:bg-transparent focus:shadow-none"
              placeholder="Optional"
            />
          </OutlinedField>
        </form>
      </Modal>
    </div>
  );
}
