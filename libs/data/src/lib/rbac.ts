export enum Role {
    OWNER = "OWNER",
    ADMIN = "ADMIN",
    VIEWER = "VIEWER"
}

export enum Permission {
    TASK_CREATE = "task:create",
    TASK_READ = "task:read",
    TASK_UPDATE = "task:update",
    TASK_DELETE = "task:delete",
    AUDIT_READ = "audit:read"
}