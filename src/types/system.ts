import { Permission } from "@/lib/permissions";

export type AdminRole = "SUPER_ADMIN" | "NORMAL_ADMIN";

export interface AuditMetadata {
  created_date: string;
  updated_date: string;
  created_by: string;
  latest_updated_by: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminUser extends AuditMetadata {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  permissions: Permission[];
}

export interface CompanyOption {
  id: string;
  name: string;
}

export type ExpiryIndicator = "VALID" | "UPCOMING" | "EXPIRED" | "NO_DATE";

export interface Company extends AuditMetadata {
  id: string;
  name: string;
  email: string;
  phone: string;
  alternativePhone: string;
  issueDate: string | null;
  expiryDate: string | null;
  tradeLicenceDate: string | null;
  eChannelIssueDate: string | null;
  eChannelDate: string | null;
  establishmentCardDate: string | null;
  tenancyDate: string | null;
  ownerCount?: number;
  employeeCount?: number;
  expiryIndicator?: ExpiryIndicator;
  hasExpiredDocs?: boolean;
  hasUpcomingDocs?: boolean;
}

export interface CompanyOwner extends AuditMetadata {
  id: string;
  companyId: string;
  name: string;
  phone: string;
  email: string;
  emiratesId: string;
  emiratesIdCopy?: DocumentRecord | null;
  passportCopy?: DocumentRecord | null;
}

export interface CompanyAdditionalField extends AuditMetadata {
  id: string;
  companyId: string;
  title: string;
  username: string;
  hasPassword: boolean;
  maskedPassword: string;
}

export type DocumentEntityType = "COMPANY" | "EMPLOYEE" | "COMPANY_OWNER";

export type DocumentCategory =
  | "TRADE_LICENCE"
  | "E_CHANNEL"
  | "ESTABLISHMENT_CARD"
  | "TENANCY"
  | "EMIRATES_ID_COPY"
  | "PASSPORT_COPY"
  | "LABOUR_CARD"
  | "EMIRATES_ID"
  | "PASSPORT"
  | "RESIDENCY"
  | "PHOTO"
  | "CONTRACT"
  | "OTHER";

export interface DocumentRecord extends AuditMetadata {
  id: string;
  entityType: DocumentEntityType;
  companyId: string | null;
  employeeId: string | null;
  companyOwnerId?: string | null;
  category: DocumentCategory;
  resourceType: "IMAGE" | "RAW";
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  issueDate: string | null;
  expiryDate: string | null;
}

export interface Employee extends AuditMetadata {
  id: string;
  companyId: string;
  companyName?: string;
  name: string;
  email: string;
  phone: string;
  issueDate: string | null;
  expiryDate: string | null;
  emiratesIdExpiryDate?: string | null;
  labourCardDate?: string | null;
  labourCardIssueDate?: string | null;
  labourCardExpiryDate?: string | null;
  labourCardNumber: string;
  emiratesIdNumber: string;
  expiryIndicator?: ExpiryIndicator;
  documentCount?: number;
  missingDocumentsCount?: number;
  uploadedCategories?: DocumentCategory[];
}

export interface DocumentCategoryStatus {
  category: DocumentCategory;
  uploaded: boolean;
  document: DocumentRecord | null;
}

export type EmployeeCategoryStatus = DocumentCategoryStatus;

export type NotificationMilestone =
  | "DAYS_30"
  | "DAYS_7"
  | "DAY_1"
  | "EXPIRY_DAY"
  | "EXPIRED";

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL" | "EXPIRED";

export interface NotificationItem extends AuditMetadata {
  id: string;
  entityType: "COMPANY" | "EMPLOYEE";
  companyId: string | null;
  companyName: string | null;
  employeeId: string | null;
  employeeName: string | null;
  documentId: string | null;
  documentCategory: string;
  documentLabel: string;
  milestone: NotificationMilestone;
  severity: NotificationSeverity;
  title: string;
  message: string;
  expiryDate: string | null;
  daysRemaining: number;
  isRead: boolean;
  readAt: string | null;
  readBy: string | null;
  status: "ACTIVE" | "OBSOLETE";
}

export interface NotificationSummary {
  totalAlerts: number;
  unreadCount: number;
  criticalAlerts: number;
  upcomingExpiries: number;
  expiredDocuments: number;
}

export interface DashboardSummaryResponse {
  visibility: {
    companies: boolean;
    employees: boolean;
    works: boolean;
    notifications: boolean;
  };
  counts: {
    totalCompanies: number | null;
    totalEmployees: number | null;
    totalWorks: number | null;
    pendingWorks: number | null;
    completedWorks: number | null;
    underProcessWorks: number | null;
    approvedWorks: number | null;
    rejectedWorks: number | null;
    returnedToModifyWorks: number | null;
    activeAlerts: number | null;
  };
}

export interface UpcomingExpiryItem {
  id: string;
  entityType: "COMPANY" | "EMPLOYEE";
  companyId: string;
  companyName: string;
  employeeId: string | null;
  employeeName: string | null;
  documentLabel: string;
  expiryDate: string;
  daysRemaining: number;
}
