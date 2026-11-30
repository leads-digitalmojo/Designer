export type Status = 'Pending' | 'Pending Approval' | 'Rework' | 'Changes' | 'Approved';

export interface Brand {
    id: string;
    name: string;
    createdAt?: string;
    deleted?: boolean;
}

export interface CreativeType {
    id: string;
    name: string;
    createdAt?: string;
    deleted?: boolean;
}

export interface Scope {
    id: string;
    name: string;
    createdAt?: string;
    deleted?: boolean;
}

export interface Comment {
    id: string;
    text: string;
    author: string;
    authorAvatar?: string | null;
    timestamp: string;
}

export interface BrandQuota {
    id: string;
    brandId: string; // This is the Brand NAME in this context for easy display
    scopeId: string; // The Scope NAME
    targets: {
        [creativeTypeId: string]: number;
    };
    delivered?: {
        [creativeTypeId: string]: number;
    };
    assignedDesigner?: string;
    deleted?: boolean;
}

export interface Designer {
    id: string;
    name: string;
    avatar?: string;
    /** false = removed from the team (kept so their past work still adds up) */
    active?: boolean;
    order?: number;
    createdAt?: string;
}

export interface AdminEntry {
    email: string;
    addedBy?: string | null;
    addedAt?: string;
}

export interface Task {
    id: string;
    title: string;
    description: string;
    link: string;
    status: Status;
    date: string; // YYYY-MM-DD format: the due date. Changes when the task is moved to another day.
    /** The day the task was first assigned. Set once, the first time `date` is changed, and never changed after that. */
    originalDate?: string;
    /** Optional last day (YYYY-MM-DD) of a From – To task. The task rolls forward day by day until then and is due on it. */
    endDate?: string;
    designerId: string;
    brand?: string;
    creativeType?: string;
    scope?: string;
    assignedBy?: string | null;
    assignedByAvatar?: string | null;
    /** Marked urgent by a manager: the whole task card turns red. */
    priority?: boolean;
    /** How many sub-tasks were done in this task. Starts at 1. */
    subtasks?: number;
    reworkCount?: number;
    comments?: Comment[];
    createdAt?: string;
    updatedAt?: string;
    /** When the task first reached In review or Approved; fixed, so approving a task that was already in review never moves or repeats it. */
    doneAt?: string;
    /** When the task was last sent back for rework. The assigned `date` is never changed by this. */
    reworkedAt?: string;
    deleted?: boolean;
}

export type Role = 'Designer' | 'Manager';

/** Whoever is signed in: designers submit work, managers assign/review/approve. */
export interface AppUser {
    name: string;
    kind: 'designer' | 'manager';
    designerId?: string;
    email?: string;
    photo?: string;
    isAdmin?: boolean;
}

/** The Google account that signed in. */
export interface GoogleUser {
    uid: string;
    name: string;
    email?: string;
    photo?: string;
    /** The email address has been confirmed (Google accounts always are; password accounts after clicking the link we email). */
    verified: boolean;
}

/** What a signed-in person told us about themselves, saved once per Google account. */
export interface RoleProfile {
    kind: 'designer' | 'manager';
    designerId?: string;
    /** The name shown in the app. Saved once; editing it in Firestore changes it everywhere. */
    name?: string;
}

export interface FilterState {
    status: Status[];
    dateRange: {
        start: string | null;
        end: string | null;
    };
    searchQuery: string;
}

/** A designer's approved leave, both dates included (YYYY-MM-DD). */
export interface Leave {
    id: string;
    designerId: string;
    from: string;
    to: string;
    reason?: string;
    createdBy?: string;
    createdAt?: string;
}
