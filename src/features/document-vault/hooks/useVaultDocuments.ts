import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  createVaultDocument,
  deleteVaultDocument,
  getVaultDocuments,
  updateVaultDocument,
} from "../api/queries";
import type { VaultDocumentApiItem, VaultDocumentFormValues } from "../types";

export function useVaultDocuments() {
  const [documents, setDocuments] = useState<VaultDocumentApiItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (silent) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const data = await getVaultDocuments();
      setDocuments(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to load documents.",
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = async (
    values: VaultDocumentFormValues,
    editing?: VaultDocumentApiItem | null,
  ) => {
    const payload = {
      ...values,
      document_number: values.document_number.trim() || undefined,
      issued_date: values.issued_date || undefined,
      expiry_date: values.expiry_date || undefined,
      notes: values.notes.trim() || undefined,
    };
    if (editing) await updateVaultDocument(editing.id, payload);
    else await createVaultDocument(payload);
    toast.success(editing ? "Document updated." : "Document saved.");
    await refresh(true);
  };

  const remove = async (id: string | number) => {
    try {
      await deleteVaultDocument(id);
      toast.success("Document deleted.");
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete document.",
      );
    }
  };

  return { documents, isLoading, isRefreshing, refresh, save, remove };
}
