export type DocumentType =
  | "passport"
  | "nid"
  | "license"
  | "visa"
  | "insurance"
  | "warranty"
  | "other";

export interface VaultDocumentApiItem {
  id: string | number;
  name: string;
  type: DocumentType;
  document_number?: string | null;
  issued_date?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
}

export interface VaultDocumentFormValues {
  name: string;
  type: DocumentType;
  document_number: string;
  issued_date: string;
  expiry_date: string;
  notes: string;
}
