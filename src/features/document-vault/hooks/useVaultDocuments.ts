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

  // Only the first load shows the page loader; later refreshes keep the page (and any open modal) in place.
  const refresh = useCallback(async (showLoader = false) => {
    if (showLoader) setIsLoading(true);
    try {
      const data = await getVaultDocuments();
      setDocuments(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load documents.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
      await refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      return false;
    }
  };

  const save = (values: VaultDocumentFormValues, editing?: VaultDocumentApiItem | null) =>
    run(() => (editing ? updateVaultDocument(editing.id, values) : createVaultDocument(values)), editing ? "Document updated." : "Document saved.");
  const remove = (id: string | number) => run(() => deleteVaultDocument(id), "Document deleted.");

  return { documents, isLoading, refresh, save, remove };
}
