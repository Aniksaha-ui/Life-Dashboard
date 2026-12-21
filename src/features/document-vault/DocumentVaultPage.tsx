import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  BadgeCheck,
  BookMarked,
  Car,
  Clock,
  CreditCard,
  Eye,
  FileBadge,
  FileCheck2,
  FileText,
  FileWarning,
  Globe,
  Loader2,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { CopyButton } from "../../components/CopyButton";
import { DataTable } from "../../components/DataTable";
import { MobileRecordDrawer } from "../../components/MobileRecordDrawer";
import { Modal } from "../../components/Modal";
import {
  OutlinedField,
  openDatePicker,
  outlinedControlClass,
} from "../../components/OutlinedField";
import { PageLoadingState } from "../../components/PageLoadingState";
import { useVaultDocuments } from "./hooks/useVaultDocuments";
import type {
  DocumentType,
  VaultDocumentApiItem,
  VaultDocumentFormValues,
} from "./types";

type ExpiryCategory = "expired" | "expiring" | "valid" | "none";
type StatusFilter = "all" | ExpiryCategory;

const emptyForm: VaultDocumentFormValues = {
  name: "",
  type: "other",
  document_number: "",
  issued_date: "",
  expiry_date: "",
  notes: "",
};

const documentTypeMeta: Record<
  DocumentType,
  {
    label: string;
    icon: LucideIcon;
    iconClassName: string;
    badgeClassName: string;
  }
> = {
  passport: {
    label: "Passport",
    icon: BookMarked,
    iconClassName: "bg-indigo-50 text-indigo-600",
    badgeClassName: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  nid: {
    label: "NID",
    icon: CreditCard,
    iconClassName: "bg-primary-50 text-primary-600",
    badgeClassName: "bg-primary-50 text-primary-700 ring-primary-200",
  },
  license: {
    label: "License",
    icon: Car,
    iconClassName: "bg-cyan-50 text-cyan-600",
    badgeClassName: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  },
  visa: {
    label: "Visa",
    icon: Globe,
    iconClassName: "bg-violet-50 text-violet-600",
    badgeClassName: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  insurance: {
    label: "Insurance",
    icon: Shield,
    iconClassName: "bg-emerald-50 text-emerald-600",
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  warranty: {
    label: "Warranty",
    icon: FileCheck2,
    iconClassName: "bg-amber-50 text-amber-600",
    badgeClassName: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  other: {
    label: "Other",
    icon: FileText,
    iconClassName: "bg-slate-100 text-slate-600",
    badgeClassName: "bg-slate-100 text-slate-700 ring-slate-200",
  },
};

const documentTypes = Object.keys(documentTypeMeta) as DocumentType[];

function getExpiryInfo(expiryDate?: string | null): {
  category: ExpiryCategory;
  label: string;
  subtext: string;
  days: number | null;
  badgeClassName: string;
} {
  if (!expiryDate) {
    return {
      category: "none",
      label: "No expiry",
      subtext: "Does not expire",
      days: null,
      badgeClassName: "bg-slate-100 text-slate-600 ring-slate-200",
    };
  }

  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const expiry = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) {
    return {
      category: "none",
      label: "Unknown",
      subtext: expiryDate,
      days: null,
      badgeClassName: "bg-slate-100 text-slate-600 ring-slate-200",
    };
  }

  const days = Math.round(
    (expiry.getTime() - todayMidnight.getTime()) / 86400000,
  );

  if (days < 0) {
    const ago = Math.abs(days);
    return {
      category: "expired",
      label: "Expired",
      subtext: `Expired ${ago}d ago`,
      days,
      badgeClassName: "bg-rose-50 text-rose-700 ring-rose-200",
    };
  }

  if (days <= 30) {
    return {
      category: "expiring",
      label: days === 0 ? "Expires today" : `Expires in ${days}d`,
      subtext: days === 0 ? "Renew today" : `${days} days remaining`,
      days,
      badgeClassName: "bg-amber-50 text-amber-700 ring-amber-200",
    };
  }

  return {
    category: "valid",
    label: "Valid",
    subtext: `${days} days remaining`,
    days,
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  };
}

function formatDateLabel(value?: string | null) {
  if (!value) return "—";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function DocumentVaultPage() {
  const state = useVaultDocuments();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | DocumentType>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selectedDoc, setSelectedDoc] = useState<VaultDocumentApiItem | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaultDocumentApiItem | null>(null);
  const [form, setForm] = useState<VaultDocumentFormValues>(emptyForm);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    let valid = 0;
    let expiring = 0;
    let expired = 0;

    for (const doc of state.documents) {
      const info = getExpiryInfo(doc.expiry_date);
      if (info.category === "expired") expired += 1;
      else if (info.category === "expiring") expiring += 1;
      else valid += 1;
    }

    return { total: state.documents.length, valid, expiring, expired };
  }, [state.documents]);

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return state.documents.filter((doc) => {
      if (typeFilter !== "all" && doc.type !== typeFilter) return false;
      if (statusFilter !== "all") {
        const info = getExpiryInfo(doc.expiry_date);
        if (info.category !== statusFilter) return false;
      }
      if (query) {
        const haystack =
          `${doc.name} ${doc.type} ${doc.document_number ?? ""} ${doc.notes ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [state.documents, typeFilter, statusFilter, search]);

  const mobileGroups = useMemo(() => {
    const buckets: Array<{ label: string; items: VaultDocumentApiItem[] }> = [
      { label: "Action Required · Expired", items: [] },
      { label: "Expiring Within 30 Days", items: [] },
      { label: "Valid & Protected", items: [] },
      { label: "No Expiry Date", items: [] },
    ];
    for (const doc of filteredDocuments) {
      const { category } = getExpiryInfo(doc.expiry_date);
      if (category === "expired") buckets[0].items.push(doc);
      else if (category === "expiring") buckets[1].items.push(doc);
      else if (category === "valid") buckets[2].items.push(doc);
      else buckets[3].items.push(doc);
    }
    return buckets.filter((group) => group.items.length > 0);
  }, [filteredDocuments]);

  const openNew = () => {
    setSelectedDoc(null);
    setEditing(null);
    setSaveError("");
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEdit = (doc: VaultDocumentApiItem) => {
    setSelectedDoc(null);
    setEditing(doc);
    setSaveError("");
    setForm({
      name: doc.name,
      type: doc.type,
      document_number: doc.document_number || "",
      issued_date: doc.issued_date ? doc.issued_date.slice(0, 10) : "",
      expiry_date: doc.expiry_date ? doc.expiry_date.slice(0, 10) : "",
      notes: doc.notes || "",
    });
    setIsModalOpen(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      form.issued_date &&
      form.expiry_date &&
      form.expiry_date < form.issued_date
    ) {
      setSaveError("Expiry date cannot be earlier than the issued date.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await state.save(form, editing);
      setIsModalOpen(false);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to save document.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (doc: VaultDocumentApiItem) => {
    if (window.confirm(`Delete "${doc.name}"? This cannot be undone.`)) {
      await state.remove(doc.id);
      if (selectedDoc?.id === doc.id) setSelectedDoc(null);
    }
  };

  const activeFilterCount = [statusFilter !== "all"].filter(Boolean).length;
  const hasActiveFilters =
    activeFilterCount > 0 || typeFilter !== "all" || search.trim() !== "";

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  const columns = useMemo<ColumnDef<VaultDocumentApiItem>[]>(
    () => [
      {
        id: "document",
        header: "Document",
        cell: ({ row }) => {
          const doc = row.original;
          const meta = documentTypeMeta[doc.type] ?? documentTypeMeta.other;
          const Icon = meta.icon;
          return (
            <div className="flex min-w-[13rem] items-center gap-3">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${meta.iconClassName}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="max-w-xs break-words font-semibold text-slate-900">
                  {doc.name}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badgeClassName}`}
                  >
                    {meta.label}
                  </span>
                  {doc.notes && (
                    <span className="max-w-[12rem] truncate text-xs text-slate-400">
                      {doc.notes}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "number",
        header: "Document Number",
        cell: ({ row }) => {
          const num = row.original.document_number;
          if (!num) return <span className="text-sm text-slate-400">—</span>;
          return (
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-mono text-xs font-semibold text-slate-700">
                {num}
              </span>
              <CopyButton value={num} />
            </div>
          );
        },
      },
      {
        id: "issued_date",
        header: "Issued",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm text-slate-600">
            {formatDateLabel(row.original.issued_date)}
          </span>
        ),
        meta: {
          className: "hidden px-3 py-2 align-middle xl:table-cell",
          headerClassName: "hidden xl:table-cell",
        },
      },
      {
        id: "expiry_date",
        header: "Expiry",
        cell: ({ row }) => {
          const doc = row.original;
          const info = getExpiryInfo(doc.expiry_date);
          return (
            <div className="whitespace-nowrap">
              <p className="text-sm font-medium text-slate-800">
                {formatDateLabel(doc.expiry_date)}
              </p>
              <p
                className={`text-xs ${
                  info.category === "expired"
                    ? "font-semibold text-rose-600"
                    : info.category === "expiring"
                      ? "font-semibold text-amber-600"
                      : "text-slate-400"
                }`}
              >
                {info.subtext}
              </p>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const info = getExpiryInfo(row.original.expiry_date);
          return (
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${info.badgeClassName}`}
            >
              {info.category === "expired" && (
                <AlertTriangle className="h-3 w-3" />
              )}
              {info.label}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedDoc(doc);
                }}
                aria-label="View document details"
                title="View details"
                className="rounded-lg p-2 text-primary-600 hover:bg-primary-50"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  openEdit(doc);
                }}
                aria-label="Edit document"
                title="Edit document"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void remove(doc);
                }}
                aria-label="Delete document"
                title="Delete document"
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        },
      },
    ],
    [],
  );

  if (state.isLoading) return <PageLoadingState />;

  const overviewCards = [
    {
      label: "Total Documents",
      value: String(stats.total),
      hint: "Stored in vault",
      icon: ShieldCheck,
      iconClassName: "bg-primary-50 text-primary-600",
      valueClassName: "",
    },
    {
      label: "Valid",
      value: String(stats.valid),
      hint: "Active or no expiry",
      icon: BadgeCheck,
      iconClassName: "bg-emerald-50 text-emerald-600",
      valueClassName: stats.valid > 0 ? "text-emerald-600" : "",
    },
    {
      label: "Expiring Soon",
      value: String(stats.expiring),
      hint: "Next 30 days",
      icon: Clock,
      iconClassName: "bg-amber-50 text-amber-600",
      valueClassName: stats.expiring > 0 ? "text-amber-600" : "",
    },
    {
      label: "Expired",
      value: String(stats.expired),
      hint: stats.expired > 0 ? "Needs renewal" : "All up to date",
      icon: FileWarning,
      iconClassName: "bg-rose-50 text-rose-600",
      valueClassName: stats.expired > 0 ? "text-rose-600" : "",
    },
  ];

  const selectedMeta = selectedDoc
    ? documentTypeMeta[selectedDoc.type] ?? documentTypeMeta.other
    : null;
  const selectedExpiry = selectedDoc
    ? getExpiryInfo(selectedDoc.expiry_date)
    : null;

  return (
    <div className="app-management-page space-y-5 md:space-y-6">
      <header className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Document Vault
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your passport, NID, licenses, visas, insurance and
              warranties before they expire.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end xl:shrink-0">
            <button
              type="button"
              onClick={() => void state.refresh(true)}
              disabled={state.isRefreshing}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-70 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-600 sm:h-6 sm:w-6">
                <RefreshCcw
                  className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
                    state.isRefreshing ? "animate-spin" : ""
                  }`}
                />
              </span>
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={openNew}
              className="flex flex-col items-center gap-1.5 rounded-xl bg-primary-600 px-2 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-700 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 sm:h-6 sm:w-6">
                <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
              <span>New Document</span>
            </button>
          </div>
        </div>
      </header>

      <section
        aria-label="Document vault summary"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {overviewCards.map(
          ({ label, value, hint, icon: Icon, iconClassName, valueClassName }) => (
            <article
              key={label}
              className="flex min-w-[10.5rem] shrink-0 snap-start flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${iconClassName}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p
                  className={`truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums ${valueClassName}`}
                >
                  {value}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {hint}
                </p>
              </div>
            </article>
          ),
        )}
      </section>

      {/* Search & Filter Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search documents</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, number, type or notes"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-primary-600 focus:shadow-[0_0_0_3px_rgb(41_92_171_/_0.12)]"
              />
            </label>
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="vault-filters"
              className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold md:hidden ${
                filtersOpen
                  ? "border-primary-600 bg-primary-50 text-primary-700"
                  : "border-slate-300 text-slate-700"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary-600 px-1 text-[11px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <div className="hidden md:block md:w-48">
              <OutlinedField label="Expiry status">
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                  className={outlinedControlClass}
                >
                  <option value="all">All statuses</option>
                  <option value="expired">Expired</option>
                  <option value="expiring">Expiring soon (30d)</option>
                  <option value="valid">Valid</option>
                  <option value="none">No expiry</option>
                </select>
              </OutlinedField>
            </div>
          </div>

          {filtersOpen && (
            <div id="vault-filters" className="pt-1 md:hidden">
              <OutlinedField label="Expiry status">
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                  className={outlinedControlClass}
                >
                  <option value="all">All statuses</option>
                  <option value="expired">Expired</option>
                  <option value="expiring">Expiring soon (30d)</option>
                  <option value="valid">Valid</option>
                  <option value="none">No expiry</option>
                </select>
              </OutlinedField>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Document type"
            className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "all"}
              onClick={() => setTypeFilter("all")}
              className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                typeFilter === "all"
                  ? "bg-primary-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All types
            </button>
            {documentTypes.map((type) => {
              const active = typeFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(type)}
                  className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-primary-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {documentTypeMeta[type].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-2.5 sm:px-4">
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-800">
              {filteredDocuments.length}
            </span>{" "}
            {filteredDocuments.length === 1 ? "document" : "documents"} found
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:text-primary-800"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Mobile Grouped Card List */}
      <div className="space-y-4 md:hidden">
        {filteredDocuments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-semibold text-slate-900">
              {hasActiveFilters ? "No matching documents" : "No documents yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {hasActiveFilters
                ? "Try a different filter or search keyword."
                : "Add your first document to start tracking its expiry."}
            </p>
          </div>
        ) : (
          mobileGroups.map((group) => (
            <section key={group.label}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {group.label}
                </h3>
                <span className="text-[11px] font-medium text-slate-400">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {group.items.map((doc) => {
                  const meta =
                    documentTypeMeta[doc.type] ?? documentTypeMeta.other;
                  const info = getExpiryInfo(doc.expiry_date);
                  const Icon = meta.icon;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedDoc(doc)}
                      className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
                    >
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                          info.category === "expired"
                            ? "bg-rose-50 text-rose-600"
                            : meta.iconClassName
                        }`}
                      >
                        {info.category === "expired" ? (
                          <FileWarning className="h-[18px] w-[18px]" />
                        ) : (
                          <Icon className="h-[18px] w-[18px]" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {doc.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${info.badgeClassName}`}
                          >
                            {info.label}
                          </span>
                        </span>
                        <span className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">
                            {meta.label}
                            {doc.document_number
                              ? ` · ${doc.document_number}`
                              : ""}
                          </span>
                          <span className="shrink-0 text-slate-400">
                            {doc.expiry_date
                              ? formatDateLabel(doc.expiry_date)
                              : "No expiry"}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Desktop Data Table */}
      <div className="hidden md:block">
        <DataTable
          data={filteredDocuments}
          columns={columns}
          isLoading={false}
          onRowClick={setSelectedDoc}
          hideToolbarDateFilter
          hideViewColumn
          className="border-slate-200"
        />
      </div>

      {/* Document Details Drawer */}
      <MobileRecordDrawer
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        title={selectedDoc?.name || "Document Details"}
        badge={selectedExpiry?.label}
        badgeClassName={selectedExpiry?.badgeClassName}
        recordId={selectedDoc?.id}
        hero={
          selectedDoc && selectedMeta && selectedExpiry
            ? {
                icon:
                  selectedExpiry.category === "expired"
                    ? FileWarning
                    : selectedMeta.icon,
                iconClassName:
                  selectedExpiry.category === "expired"
                    ? "bg-rose-50 text-rose-600"
                    : selectedMeta.iconClassName,
                overline: `${selectedMeta.label} Document`,
                value: selectedDoc.name,
                meta: selectedExpiry.subtext,
                stats: [
                  {
                    label: "Issued Date",
                    value: formatDateLabel(selectedDoc.issued_date),
                  },
                  {
                    label: "Expiry Date",
                    value: formatDateLabel(selectedDoc.expiry_date),
                    valueClassName:
                      selectedExpiry.category === "expired"
                        ? "text-rose-600"
                        : selectedExpiry.category === "expiring"
                          ? "text-amber-600"
                          : undefined,
                  },
                ],
              }
            : undefined
        }
        details={
          selectedDoc && selectedMeta
            ? [
                {
                  label: "Document Type",
                  value: (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${selectedMeta.badgeClassName}`}
                    >
                      {selectedMeta.label}
                    </span>
                  ),
                },
                {
                  label: "Document Number",
                  value: selectedDoc.document_number ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-sm">
                      {selectedDoc.document_number}
                      <CopyButton value={selectedDoc.document_number} />
                    </span>
                  ) : (
                    "—"
                  ),
                },
                {
                  label: "Issued Date",
                  value: formatDateLabel(selectedDoc.issued_date),
                },
                {
                  label: "Expiry Date",
                  value: formatDateLabel(selectedDoc.expiry_date),
                },
                {
                  label: "Notes",
                  value: selectedDoc.notes || "No additional notes.",
                  fullWidth: true,
                },
              ]
            : []
        }
        footer={
          selectedDoc && (
            <>
              <button
                type="button"
                onClick={() => void remove(selectedDoc)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <button
                type="button"
                onClick={() => openEdit(selectedDoc)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
              >
                <Pencil className="h-4 w-4" /> Edit Document
              </button>
            </>
          )
        }
      />

      {/* Create / Edit Document Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? "Edit Document" : "New Document"}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              form="document-form"
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Save Document"}
            </button>
          </>
        }
      >
        <form
          id="document-form"
          onSubmit={submit}
          className="grid items-center gap-4"
        >
          {saveError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              <FileBadge className="h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
          <OutlinedField label="Document name">
            <input
              required
              autoFocus
              maxLength={160}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={outlinedControlClass}
              placeholder="e.g. Bangladesh Passport"
            />
          </OutlinedField>
          <div className="grid gap-4 sm:grid-cols-2">
            <OutlinedField label="Type">
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as VaultDocumentFormValues["type"],
                  })
                }
                className={outlinedControlClass}
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {documentTypeMeta[type].label}
                  </option>
                ))}
              </select>
            </OutlinedField>
            <OutlinedField label="Document number">
              <input
                maxLength={100}
                value={form.document_number}
                onChange={(e) =>
                  setForm({ ...form, document_number: e.target.value })
                }
                className={outlinedControlClass}
                placeholder="Optional"
              />
            </OutlinedField>
            <OutlinedField label="Issued date">
              <input
                type="date"
                onClick={openDatePicker}
                value={form.issued_date}
                max={form.expiry_date || undefined}
                onChange={(e) =>
                  setForm({ ...form, issued_date: e.target.value })
                }
                className={outlinedControlClass}
              />
            </OutlinedField>
            <OutlinedField label="Expiry date">
              <input
                type="date"
                onClick={openDatePicker}
                value={form.expiry_date}
                min={form.issued_date || undefined}
                onChange={(e) =>
                  setForm({ ...form, expiry_date: e.target.value })
                }
                className={outlinedControlClass}
              />
            </OutlinedField>
          </div>
          <OutlinedField label="Notes">
            <textarea
              maxLength={2000}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="min-h-24 w-full resize-y border-0 bg-transparent p-0 text-sm outline-none focus:bg-transparent focus:shadow-none"
              placeholder="Issuing authority, renewal office, or reminder notes"
            />
          </OutlinedField>
        </form>
      </Modal>
    </div>
  );
}
