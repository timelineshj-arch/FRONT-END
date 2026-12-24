export const ALL_PERMISSIONS = [
  "dashboard.view",
  "companies.view",
  "companies.create",
  "companies.edit",
  "companies.delete",
  "company_owners.manage",
  "company_additional_data.manage",
  "employees.view",
  "employees.create",
  "employees.edit",
  "employees.delete",
  "documents.view",
  "documents.upload",
  "documents.delete",
  "documents.download",
  "works.view",
  "works.create",
  "works.edit",
  "works.complete",
  "works.update_status",
  "works.delete",
  "notifications.view",
  "notifications.manage",
  "admins.view",
  "admins.create",
  "admins.edit",
  "admins.delete",
  "admins.permissions.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export interface PermissionSection {
  id: string;
  title: string;
  permissions: Array<{
    key: Permission;
    label: string;
  }>;
}

export const PERMISSION_SECTIONS: PermissionSection[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    permissions: [{ key: "dashboard.view", label: "View Dashboard" }],
  },
  {
    id: "companies",
    title: "Company Management",
    permissions: [
      { key: "companies.view", label: "View Companies" },
      { key: "companies.create", label: "Create Companies" },
      { key: "companies.edit", label: "Edit Companies" },
      { key: "companies.delete", label: "Delete / Archive Companies" },
      { key: "company_owners.manage", label: "Manage Company Owners" },
      {
        key: "company_additional_data.manage",
        label: "Manage Additional Fields",
      },
    ],
  },
  {
    id: "employees",
    title: "Employee Management",
    permissions: [
      { key: "employees.view", label: "View Employees" },
      { key: "employees.create", label: "Create Employees" },
      { key: "employees.edit", label: "Edit Employees" },
      { key: "employees.delete", label: "Delete / Archive Employees" },
    ],
  },
  {
    id: "documents",
    title: "Document Management",
    permissions: [
      { key: "documents.view", label: "View Documents" },
      { key: "documents.upload", label: "Upload / Replace Documents" },
      { key: "documents.download", label: "Download Documents" },
      { key: "documents.delete", label: "Delete Documents" },
    ],
  },
  {
    id: "works",
    title: "Work Tracker",
    permissions: [
      { key: "works.view", label: "View Works" },
      { key: "works.create", label: "Create Works" },
      { key: "works.edit", label: "Edit Works" },
      { key: "works.complete", label: "Mark Works Complete" },
      { key: "works.update_status", label: "Update Work Status" },
      { key: "works.delete", label: "Delete Works" },
    ],
  },
  {
    id: "notifications",
    title: "Notifications & Alerts",
    permissions: [
      { key: "notifications.view", label: "View Notifications" },
      { key: "notifications.manage", label: "Manage / Mark Read" },
    ],
  },
  {
    id: "admins",
    title: "Admin Management",
    permissions: [
      { key: "admins.view", label: "View Admins" },
      { key: "admins.create", label: "Create Admins" },
      { key: "admins.edit", label: "Edit Admins" },
      { key: "admins.delete", label: "Delete Admins" },
      {
        key: "admins.permissions.manage",
        label: "Manage Admin Permissions",
      },
    ],
  },
];

export interface AuthAdminLike {
  role: "SUPER_ADMIN" | "NORMAL_ADMIN";
  permissions: Permission[];
}

export function hasPermission(
  admin: AuthAdminLike | null | undefined,
  permission: Permission
): boolean {
  if (!admin) return false;
  if (admin.role === "SUPER_ADMIN") return true;
  return admin.permissions.includes(permission);
}

export function hasAnyPermission(
  admin: AuthAdminLike | null | undefined,
  permissions: Permission[]
): boolean {
  if (!admin) return false;
  if (admin.role === "SUPER_ADMIN") return true;
  return permissions.some((p) => admin.permissions.includes(p));
}
