import { request } from "../../tasks-habits/api/queries";
import type { VaultDocumentApiItem, VaultDocumentFormValues } from "../types";

export const getVaultDocuments = () =>
  request<VaultDocumentApiItem[]>("/vault-documents");

export const createVaultDocument = (values: VaultDocumentFormValues) =>
  request("/vault-documents", { method: "POST", body: JSON.stringify(values) });

export const updateVaultDocument = (
  id: string | number,
  values: VaultDocumentFormValues,
) =>
  request(`/vault-documents/${id}`, {
    method: "PUT",
    body: JSON.stringify(values),
  });

export const deleteVaultDocument = (id: string | number) =>
  request(`/vault-documents/${id}`, { method: "DELETE" });
