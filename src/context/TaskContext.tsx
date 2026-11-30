import { createContext, useContext, useState, useRef, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import type { Task, Designer, Role, Status, FilterState, Brand, CreativeType, Scope, BrandQuota, AppUser, GoogleUser, RoleProfile, AdminEntry, Leave } from '../types';
import { SUPER_ADMIN_EMAIL, LEAVE_ADMIN_EMAILS, isCompanyEmail } from '../constants/admin';
import { designers as initialDesigners, getUpcomingDays, initialCreativeTypes, initialScopes } from '../services/mockData';
import { sortTypes, ADDED_TYPES, TYPE_RENAMES, TYPE_ORDER } from '../utils/points';

const uid = () => Math.random().toString(36).slice(2, 11);
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '_');
import toast from 'react-hot-toast';
import { collection, onSnapshot, setDoc, updateDoc, deleteDoc, deleteField, increment, arrayUnion, doc, writeBatch, type WriteBatch } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isSynced } from '../utils/taskType';
import {
    onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword,
    sendPasswordResetEmail, sendEmailVerification, updateProfile,
} from 'firebase/auth';

const tasksCol = collection(db, 'tasks');
const brandsCol = collection(db, 'brands');
const quotasCol = collection(db, 'quotas');
const leavesCol = collection(db, 'leaves');
// Fields set by the app itself; a caller's copy of them is never written back to a task
const SERVER_FIELDS = ['id', 'updatedAt', 'createdAt', 'comments', 'doneAt', 'reworkCount', 'reworkedAt'];
const adminsCol = collection(db, 'admins');
const designersCol = collection(db, 'designers');
const usersCol = collection(db, 'users');
const scopesCol = collection(db, 'scopes');
const typesCol = collection(db, 'creativeTypes');
const listsMetaRef = doc(db, 'settings', 'lists');
// Same name (ignoring case, spacing and punctuation such as - vs –) twice = duplicate. The oldest is kept; admins delete the rest. Tasks refer to names, so nothing breaks.
const dupeIds = (list: { id: string; name: string; createdAt?: string }[] | null) => {
    const seen = new Map<string, { id: string; createdAt?: string }>(), extra: string[] = [];
    for (const x of [...(list ?? [])].sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id))) {
        const k = x.name.toLowerCase().replace(/[^\p{L}\p{N}<>]+/gu, '');
        if (seen.has(k)) extra.push(x.id); else seen.set(k, x);
    }
    return extra;
};
const clean = <T extends object>(o: T) => JSON.parse(JSON.stringify(o)) as T; // Firestore rejects undefined

interface TaskContextType {
    tasks: Task[];
    designers: Designer[];
    activeDesignerId: string;
    setActiveDesignerId: (id: string) => void;
    role: Role;
    user: AppUser | null;
    isAdmin: boolean;
    /** true for the two accounts allowed to mark leaves */
    canManageLeaves: boolean;
    leaves: Leave[];
    addLeave: (leave: { designerId: string; from: string; to: string; reason?: string }) => Promise<void>;
    deleteLeave: (id: string) => Promise<void>;
    /** the leave covering this designer on this day, if any */
    leaveOn: (designerId: string, date: string) => Leave | undefined;
    managers: string[];
    adminNeedsConfirm: boolean;
    /** Why a signed-in person is kept out of the app (null = allowed). The database refuses them too (firestore.rules). */
    accessBlocked: 'domain' | 'unverified' | null;
    admins: AdminEntry[];
    allDesigners: Designer[];
    addAdmin: (email: string) => Promise<void>;
    removeAdmin: (email: string) => Promise<void>;
    addDesigner: (name: string) => Promise<void>;
    setDesignerActive: (id: string, active: boolean) => Promise<void>;
    googleUser: GoogleUser | null;
    authLoading: boolean;
    signInWithGoogle: () => Promise<void>;
    signInWithEmail: (email: string, password: string) => Promise<void>;
    signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
    resetPassword: (email: string) => Promise<void>;
    resendVerification: () => Promise<void>;
    refreshVerification: () => Promise<boolean>;
    chooseRole: (profile: RoleProfile) => Promise<void>;
    changeRole: () => void;
    logout: () => Promise<void>;

    addTask: (task: Task) => Promise<void>;
    /** Sets a task's sub-tasks. Raising it adds the extra ones as separate duplicate tasks under it; lowering it just changes the number. */
    setSubtasks: (taskId: string, n: number) => Promise<void>;
    updateTaskStatus: (taskId: string, status: Status) => Promise<void>;
    updateTask: (task: Partial<Task> & { id: string }) => Promise<void>;
    deleteTask: (taskId: string) => Promise<void>;
    addComment: (taskId: string, text: string) => Promise<void>;

    brands: Brand[];
    addBrand: (name: string) => Promise<void>;
    deleteBrand: (id: string) => Promise<void>;
    updateBrand: (id: string, name: string) => Promise<void>;

    creativeTypes: CreativeType[];
    /** What the Type dropdowns offer: the team's list in its set order (plus `keep`, a type an existing task already has). */
    typeChoices: (keep?: string) => CreativeType[];
    addCreativeType: (name: string) => Promise<void>;
    deleteCreativeType: (id: string) => Promise<void>;

    scopes: Scope[];
    addScope: (name: string) => Promise<void>;
    deleteScope: (id: string) => Promise<void>;

    quotas: BrandQuota[];
    updateQuota: (quota: Partial<BrandQuota>) => Promise<void>;
    deleteQuota: (id: string) => Promise<void>;

    selectedTask: Task | null;
    setSelectedTask: (task: Task | null) => void;

    isDrawerOpen: boolean;
    setIsDrawerOpen: (isOpen: boolean) => void;

    isAddTaskOpen: boolean;
    setAddTaskOpen: (isOpen: boolean) => void;

    newTaskDefaults: { date?: string } | null;
    setNewTaskDefaults: (defaults: { date?: string } | null) => void;

    isAddDesignerOpen: boolean;
    setAddDesignerOpen: (isOpen: boolean) => void;

    filters: FilterState;
    setFilters: (filters: FilterState) => void;

    registerScrollContainer: (ref: HTMLDivElement | null) => void;
    scrollToToday: () => void;
    scrollByAmount: (amount: number) => void;

    lastAddedTaskId: string | null;
    viewMode: 'comfortable' | 'compact';
    setViewMode: (mode: 'comfortable' | 'compact') => void;

    allTasks: Task[];

    isLoading: boolean;
    isSyncing: boolean;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider = ({ children }: { children: ReactNode }) => {
    const [tasks, setTasks] = useState<Task[]>([]);
    // Google sign-in. After it, the person says whether they are an account manager or a designer (saved per account).
    const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [profileDoc, setProfileDoc] = useState<{ uid: string; data: RoleProfile | null } | null>(null);
    const [changingRole, setChangingRole] = useState(false);
    const [pickedDesigner, setPickedDesigner] = useState<string | null>(null);
    useEffect(() => onAuthStateChanged(auth, u => {
        setGoogleUser(u ? { uid: u.uid, name: u.displayName || u.email || 'User', email: u.email || undefined, photo: u.photoURL || undefined, verified: u.emailVerified } : null);
        setAuthReady(true);
    }), []);
    // Only verified company accounts get any data; for everyone else no listener is started (the rules would refuse them anyway)
    const accessBlocked: 'domain' | 'unverified' | null = !googleUser ? null : !isCompanyEmail(googleUser.email) ? 'domain' : !googleUser.verified ? 'unverified' : null;
    const googleUid = googleUser && !accessBlocked ? googleUser.uid : undefined;

    // Admins and designers live in Firestore. Nothing is loaded until someone has signed in.
    const [admins, setAdmins] = useState<AdminEntry[] | null>(null);
    const [designerDocs, setDesignerDocs] = useState<Designer[] | null>(null);
    useEffect(() => {
        if (!googleUid) return;
        const offA = onSnapshot(adminsCol, s => setAdmins(s.docs.map(d => d.data() as AdminEntry)), e => { toast.error('Firestore: ' + e.message); setAdmins([]); });
        const offD = onSnapshot(designersCol, s => setDesignerDocs(s.docs.map(d => d.data() as Designer)), e => { toast.error('Firestore: ' + e.message); setDesignerDocs([]); });
        return () => { offA(); offD(); };
    }, [googleUid]);
    const email = googleUser?.email?.toLowerCase();
    const onAdminList = !!email && (email === SUPER_ADMIN_EMAIL || !!admins?.some(a => a.email.toLowerCase() === email));
    const isAdmin = onAdminList && !!googleUser?.verified;
    const canManageLeaves = isAdmin || (!!email && LEAVE_ADMIN_EMAILS.includes(email) && !!googleUser?.verified); // every admin, plus the two named accounts
    const [leaves, setLeaves] = useState<Leave[]>([]);
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(leavesCol, s => setLeaves(s.docs.map(d => d.data() as Leave).sort((a, b) => a.from.localeCompare(b.from))), e => toast.error('Firestore: ' + e.message));
    }, [googleUid]);
    const leaveOn = useCallback((designerId: string, date: string) => leaves.find(l => l.designerId === designerId && l.from <= date && date <= l.to), [leaves]);
    const addLeave = useCallback(async (l: { designerId: string; from: string; to: string; reason?: string }) => {
        if (!canManageLeaves) { toast.error('Only leave admins can mark leaves'); return; }
        const id = uid();
        await setDoc(doc(leavesCol, id), clean({ ...l, id, createdBy: email, createdAt: new Date().toISOString() })).then(() => toast.success('Leave marked')).catch(e => toast.error(e.message));
    }, [canManageLeaves, email]);
    const deleteLeave = useCallback(async (id: string) => { await deleteDoc(doc(leavesCol, id)).catch(e => toast.error(e.message)); }, []);
    // an admin who signed up with a password still has to confirm the email once to get admin powers
    const adminNeedsConfirm = onAdminList && !googleUser?.verified;
    // until the team is saved in Firestore the built-in list is used; the first admin to sign in saves it
    const allDesigners = useMemo(() => designerDocs && designerDocs.length ? [...designerDocs].sort((a, b) => (a.order ?? 999) - (b.order ?? 999)) : initialDesigners, [designerDocs]);
    const designers = useMemo(() => allDesigners.filter(d => d.active !== false), [allDesigners]);
    const seeded = useRef(false);
    useEffect(() => {
        if (!isAdmin || designerDocs === null || designerDocs.length > 0 || seeded.current) return;
        seeded.current = true;
        const batch = writeBatch(db);
        initialDesigners.forEach((d, i) => batch.set(doc(designersCol, d.id), { ...d, active: true, order: i }));
        batch.commit().catch(e => toast.error(e.message));
    }, [isAdmin, designerDocs]);
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(doc(db, 'users', googleUid), snap => setProfileDoc({ uid: googleUid, data: snap.exists() ? snap.data() as RoleProfile : null }),
            err => { toast.error('Firestore: ' + err.message); setProfileDoc({ uid: googleUid, data: null }); });
    }, [googleUid]);
    const profile = googleUid && profileDoc?.uid === googleUid ? profileDoc.data : null;
    // still deciding who is signed in: Firebase is restoring the session, or the saved role is loading
    const authLoading = !authReady || (!!googleUid && (profileDoc?.uid !== googleUid || admins === null || designerDocs === null));
    const user = useMemo<AppUser | null>(() => {
        if (!googleUser) return null;
        // admins work as account managers (with the Team page on top) and are never asked for a role
        if (isAdmin) return { name: profile?.name || googleUser.name, kind: 'manager', isAdmin: true, email: googleUser.email, photo: googleUser.photo };
        if (!profile || changingRole) return null;
        const d = profile.kind === 'designer' ? designers.find(x => x.id === profile.designerId) : undefined;
        if (profile.kind === 'designer' && !d) return null;
        return { name: d?.name || profile.name || googleUser.name, kind: profile.kind, designerId: d?.id, email: googleUser.email, photo: googleUser.photo };
    }, [googleUser, profile, changingRole, isAdmin, designers]);
    const activeDesignerId = pickedDesigner ?? user?.designerId ?? designers[0]?.id ?? '';
    const setActiveDesignerId = useCallback((id: string) => setPickedDesigner(id), []);
    // designers can submit work; everyone else who signs in (account managers) can assign, review and approve
    const role: Role = user?.kind === 'designer' ? 'Designer' : 'Manager';

    // Account managers = everyone who has signed in as one (or is an admin). Nothing is hardcoded.
    const [userDocs, setUserDocs] = useState<{ name?: string; kind?: string; email?: string; updatedAt?: string }[] | null>(null);
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(usersCol, s => setUserDocs(s.docs.map(d => d.data() as { name?: string; kind?: string; email?: string; updatedAt?: string })), () => setUserDocs([]));
    }, [googleUid]);
    // an admin's account is recorded as a manager the first time they sign in (designers and managers record it when choosing a role)
    useEffect(() => {
        if (!isAdmin || !googleUser || profile) return;
        setDoc(doc(usersCol, googleUser.uid), clean({ name: googleUser.name, email: googleUser.email, kind: 'manager', isAdmin: true, updatedAt: new Date().toISOString() }), { merge: true }).catch(() => {});
    }, [isAdmin, googleUser, profile]);
    const managers = useMemo(() => {
        // one entry per account: keyed by email (a person can have more than one record), showing the saved name
        const byAccount = new Map<string, { name: string; updatedAt: string }>();
        for (const u of userDocs ?? []) {
            if (u.kind !== 'manager' || !u.name) continue;
            // the main admin (the developer) is not listed as an account manager; other admins still are
            if (u.email?.toLowerCase() === SUPER_ADMIN_EMAIL) continue;
            const key = (u.email || u.name).toLowerCase();
            const prev = byAccount.get(key);
            if (!prev || (u.updatedAt || '') > prev.updatedAt) byAccount.set(key, { name: u.name.trim(), updatedAt: u.updatedAt || '' });
        }
        return [...new Set([...byAccount.values()].map(v => v.name))].sort((a, b) => a.localeCompare(b));
    }, [userDocs]);
    const signInWithGoogle = useCallback(async () => { await signInWithPopup(auth, new GoogleAuthProvider()); }, []);
    const signInWithEmail = useCallback(async (mail: string, password: string) => { await signInWithEmailAndPassword(auth, mail.trim(), password); }, []);
    // A new password account signs straight in. Only admin powers need a confirmed email (see isAdmin).
    const signUpWithEmail = useCallback(async (name: string, mail: string, password: string) => {
        const cred = await createUserWithEmailAndPassword(auth, mail.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        setGoogleUser(g => g ? { ...g, name: name.trim() } : g);
    }, []);
    const resetPassword = useCallback(async (mail: string) => { await sendPasswordResetEmail(auth, mail.trim()); }, []);
    const resendVerification = useCallback(async () => { if (auth.currentUser) await sendEmailVerification(auth.currentUser); }, []);
    // After clicking the emailed link: re-read the account and get a fresh token, so the database sees the verified email too
    const refreshVerification = useCallback(async () => {
        const u = auth.currentUser;
        if (!u) return false;
        await u.reload();
        await u.getIdToken(true);
        setGoogleUser(g => g ? { ...g, verified: u.emailVerified, name: u.displayName || g.name } : g);
        return u.emailVerified;
    }, []);
    const chooseRole = useCallback(async (p: RoleProfile) => {
        if (!googleUser) return;
        await setDoc(doc(db, 'users', googleUser.uid), clean({ ...p, name: profile?.name || googleUser.name, email: googleUser.email, updatedAt: new Date().toISOString() }), { merge: true });
        setPickedDesigner(null);
        setChangingRole(false);
    }, [googleUser, profile]);
    const changeRole = useCallback(() => setChangingRole(true), []);

    // ---- admin actions (also enforced by the Firestore rules in firestore.rules)
    const addAdmin = useCallback(async (raw: string) => {
        const em = raw.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { toast.error('Enter a valid email address'); return; }
        if (em === SUPER_ADMIN_EMAIL || admins?.some(a => a.email.toLowerCase() === em)) { toast.error(`${em} is already an admin`); return; }
        await setDoc(doc(adminsCol, em), { email: em, addedBy: googleUser?.email ?? null, addedAt: new Date().toISOString() })
            .then(() => toast.success(`${em} is now an admin`)).catch(e => toast.error(e.message));
    }, [admins, googleUser]);
    const removeAdmin = useCallback(async (em: string) => {
        if (em.toLowerCase() === SUPER_ADMIN_EMAIL) { toast.error('The main admin cannot be removed'); return; }
        await deleteDoc(doc(adminsCol, em.toLowerCase())).then(() => toast.success(`${em} is no longer an admin`)).catch(e => toast.error(e.message));
    }, []);
    const addDesigner = useCallback(async (raw: string) => {
        const name = raw.trim();
        if (!name) return;
        if (allDesigners.some(d => d.name.toLowerCase() === name.toLowerCase())) { toast.error(`A designer called "${name}" already exists`); return; }
        const id = `d_${slug(name).replace(/[^a-z0-9_]/g, '')}_${uid().slice(0, 4)}`;
        const batch = writeBatch(db);
        // the very first save also stores the built-in team so it isn't lost
        if (!designerDocs?.length) initialDesigners.forEach((d, i) => batch.set(doc(designersCol, d.id), { ...d, active: true, order: i }));
        batch.set(doc(designersCol, id), { id, name, active: true, order: Math.max(-1, ...allDesigners.map(d => d.order ?? 0)) + 1, createdAt: new Date().toISOString() });
        await batch.commit().then(() => toast.success(`${name} added`)).catch(e => toast.error(e.message));
    }, [allDesigners, designerDocs]);
    // removing keeps the designer's past tasks and points; they just leave every list
    const setDesignerActive = useCallback(async (id: string, active: boolean) => {
        await setDoc(doc(designersCol, id), { active }, { merge: true }).catch(e => toast.error(e.message));
    }, []);
    const logout = useCallback(async () => {
        await signOut(auth);
        setChangingRole(false);
        setPickedDesigner(null);
    }, []);
    // the board layout is remembered on this device
    const [viewMode, setViewModeState] = useState<'comfortable' | 'compact'>(() => {
        try { return localStorage.getItem('dt_view') === 'compact' ? 'compact' : 'comfortable'; } catch { return 'comfortable'; }
    });
    const setViewMode = useCallback((m: 'comfortable' | 'compact') => {
        setViewModeState(m);
        try { localStorage.setItem('dt_view', m); } catch { /* private mode: not remembered */ }
    }, []);

    const isLoading = false;
    const isSyncing = false;

    const [brands, setBrands] = useState<Brand[]>([]);
    // Scopes and creative types are saved in Firestore. Until the first save they show the built-in defaults.
    const [listDocs, setListDocs] = useState<{ scopes: Scope[] | null; types: CreativeType[] | null; seeded: boolean | null; typesAdded: boolean | null }>({ scopes: null, types: null, seeded: null, typesAdded: null });
    const normType = (s: string) => s.replace(/\s+/g, ' ').trim();
    useEffect(() => {
        if (!googleUid) return;
        const offS = onSnapshot(scopesCol, s => setListDocs(p => ({ ...p, scopes: s.docs.map(d => d.data() as Scope) })), e => toast.error('Firestore: ' + e.message));
        const offT = onSnapshot(typesCol, s => setListDocs(p => ({ ...p, types: s.docs.map(d => d.data() as CreativeType) })), e => toast.error('Firestore: ' + e.message));
        const offM = onSnapshot(listsMetaRef, s => setListDocs(p => ({ ...p, seeded: s.exists(), typesAdded: !!s.data()?.typesCategories })), e => toast.error('Firestore: ' + e.message));
        return () => { offS(); offT(); offM(); };
    }, [googleUid]);
    // first time only: save the built-in scopes and types so they can be edited. The flag stops them coming back after a delete.
    useEffect(() => {
        if (!googleUid || listDocs.seeded !== false) return;
        const batch = writeBatch(db);
        batch.set(listsMetaRef, { seededAt: new Date().toISOString() });
        const now = new Date().toISOString();
        for (const [col, items] of [[scopesCol, initialScopes], [typesCol, initialCreativeTypes]] as const) {
            for (const it of items) { const id = slug(it.name); batch.set(doc(col, id), { id, name: it.name, createdAt: now }); }
        }
        batch.commit().catch(e => toast.error(e.message));
    }, [googleUid, listDocs.seeded]);
    // one time, for teams set up before these types existed: save the new rate-card types (the flag stops a deleted one coming back)
    useEffect(() => {
        if (!googleUid || !isAdmin || !listDocs.seeded || listDocs.typesAdded !== false || listDocs.types === null) return;
        const batch = writeBatch(db);
        const now = new Date().toISOString();
        // earlier names get their category prefix (Podcast Teaser -> Podcast: Teaser), then anything still missing is added
        const have = new Set<string>();
        for (const t of listDocs.types) {
            const renamed = TYPE_RENAMES[normType(t.name)];
            if (renamed) batch.update(doc(typesCol, t.id), { name: renamed });
            have.add((renamed ?? normType(t.name)).toLowerCase());
        }
        for (const name of ADDED_TYPES) if (!have.has(name.toLowerCase())) { const id = uid(); batch.set(doc(typesCol, id), { id, name, createdAt: now }); }
        batch.set(listsMetaRef, { typesCategories: true }, { merge: true });
        batch.commit().catch(e => toast.error(e.message));
    }, [googleUid, isAdmin, listDocs.seeded, listDocs.typesAdded, listDocs.types]);
    // tasks saved with an earlier type name move to the new one (their time and counts stay the same). Safe to repeat: nothing is left to rename the second time.
    useEffect(() => {
        if (!isAdmin) return;
        const old = tasks.filter(t => t.creativeType && TYPE_RENAMES[normType(t.creativeType)]);
        for (let i = 0; i < old.length; i += 400) {
            const batch = writeBatch(db);
            old.slice(i, i + 400).forEach(t => batch.update(doc(tasksCol, t.id), { creativeType: TYPE_RENAMES[normType(t.creativeType!)] }));
            batch.commit().catch(e => toast.error(e.message));
        }
    }, [isAdmin, tasks]);
    const noDupes = <T extends { id: string; name: string; createdAt?: string }>(l: T[]) => { const d = new Set(dupeIds(l)); return l.filter(x => !d.has(x.id)); };
    const scopes: Scope[] = noDupes(listDocs.seeded && listDocs.scopes ? listDocs.scopes : initialScopes);
    const creativeTypes: CreativeType[] = sortTypes(noDupes(listDocs.seeded && listDocs.types ? listDocs.types : initialCreativeTypes)).filter(t => !/^misc/i.test(t.name));
    const typeChoices = useCallback((keep?: string): CreativeType[] => {
        const all = listDocs.seeded && listDocs.types ? listDocs.types : initialCreativeTypes;
        const find = (n: string) => all.find(t => normType(t.name) === n);
        const out = TYPE_ORDER.map((n, i) => find(n) ?? { id: `list-${i}`, name: n });
        const k = keep ? normType(keep) : '';
        if (k && !TYPE_ORDER.includes(k)) out.push(find(k) ?? { id: 'keep', name: keep! });
        return out;
    }, [listDocs.seeded, listDocs.types]);
    const [quotas, setQuotas] = useState<BrandQuota[]>([]);

    // only the id is stored: the open task is always read from the live list, so it can never be a stale copy
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const selectedTask = useMemo(() => tasks.find(t => t.id === selectedTaskId) ?? null, [tasks, selectedTaskId]);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const [isAddTaskOpen, setAddTaskOpen] = useState(false);
    const [newTaskDefaults, setNewTaskDefaults] = useState<{ date?: string } | null>(null);

    const [isAddDesignerOpen, setAddDesignerOpen] = useState(false);

    const [filters, setFilters] = useState<FilterState>({
        status: [],
        dateRange: { start: null, end: null },
        searchQuery: ''
    });

    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const [lastAddedTaskId, setLastAddedTaskId] = useState<string | null>(null);


    // tasks, brands and quotas sync live from Firestore; creative types, scopes and designers are fixed lists
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(tasksCol, snap => setTasks(snap.docs.map(d => d.data() as Task)), err => toast.error('Firestore: ' + err.message));
    }, [googleUid]);

    const quotasRef = useRef<BrandQuota[]>([]);
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(brandsCol, snap => setBrands(snap.docs.map(d => d.data() as Brand)), err => toast.error('Firestore: ' + err.message));
    }, [googleUid]);
    useEffect(() => {
        if (!googleUid) return;
        return onSnapshot(quotasCol, snap => {
            const qs = snap.docs.map(d => d.data() as BrandQuota);
            quotasRef.current = qs;
            setQuotas(qs);
        }, err => toast.error('Firestore: ' + err.message));
    }, [googleUid]);
    // A task created with n sub-tasks becomes n separate tasks: the one given, plus n-1 duplicates under it.
    // Each holds 1 sub-task, so the counts still add up to n. Their times are a millisecond apart so the copies sit under the original.
    const addTask = useCallback(async (task: Task) => {
        const n = Math.min(Math.max(1, Math.floor(task.subtasks ?? 1)), 50);
        const base = Date.now(), ids: string[] = [];
        for (let i = 0; i < n; i++) {
            const id = uid(), at = new Date(base + i).toISOString();
            ids.push(id);
            setDoc(doc(tasksCol, id), clean({ ...task, id, ...(n > 1 && { subtasks: 1 }), createdAt: at, updatedAt: at })).catch(e => toast.error(e.message));
        }
        setLastAddedTaskId(ids[0]);
        toast.success(n > 1 ? `Task created with ${n - 1} duplicate${n > 2 ? 's' : ''}` : 'Task created successfully');
    }, []);

    // `extra` carries values only Firestore can compute (counters), so they are applied on the server, not from a local copy.
    const updateTask = useCallback(async (taskUpdate: Partial<Task> & { id: string }, extra: Record<string, unknown> = {}) => {
        const oldTask = tasks.find(t => t.id === taskUpdate.id);
        if (!oldTask) return;
        const now = new Date().toISOString();
        const updated = { ...oldTask, ...taskUpdate, updatedAt: now };
        // the day a task counts in the Daily Log is fixed when it first reaches review/approval, and cleared if it goes back to being worked on
        updated.doneAt = isSynced(updated) ? (oldTask.doneAt || now) : undefined;

        // Write only the fields that really changed. Two people editing one task at once (a comment, a status, a brand) no longer overwrite each other.
        const patch: Record<string, unknown> = { ...extra };
        for (const [k, v] of Object.entries(taskUpdate)) {
            if (SERVER_FIELDS.includes(k)) continue;
            if (JSON.stringify(v) !== JSON.stringify(oldTask[k as keyof Task])) patch[k] = v === undefined ? deleteField() : v;
        }
        // the first time the date moves, remember the day the task was first assigned; it is never overwritten
        if (taskUpdate.date && taskUpdate.date !== oldTask.date && !oldTask.originalDate) patch.originalDate = oldTask.date;
        if (updated.doneAt !== oldTask.doneAt) patch.doneAt = updated.doneAt ?? deleteField();
        patch.updatedAt = now;
        updateDoc(doc(tasksCol, updated.id), patch).catch(e => toast.error(e.message));
    }, [tasks]);

    const setSubtasks = useCallback(async (taskId: string, n: number) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        const have = Math.max(1, task.subtasks ?? 1), want = Math.min(Math.max(1, Math.floor(n)), 50);
        if (want <= have) { await updateTask({ id: taskId, subtasks: want }); return; }
        // the extra sub-tasks become duplicates under this task (fresh, Pending, 1 sub-task each); this task keeps its own count
        const base = Date.now(), now = (i: number) => new Date(base + i).toISOString();
        for (let i = 1; i <= want - have; i++) {
            const id = uid();
            const { comments, doneAt, reworkedAt, reworkCount, originalDate, ...rest } = task;
            void comments; void doneAt; void reworkedAt; void reworkCount; void originalDate;
            setDoc(doc(tasksCol, id), clean({ ...rest, id, status: 'Pending' as Status, subtasks: 1, createdAt: now(i), updatedAt: now(i) })).catch(e => toast.error(e.message));
        }
        toast.success(`${want - have} duplicate${want - have > 1 ? 's' : ''} created`);
    }, [tasks, updateTask]);

    const updateTaskStatus = useCallback(async (taskId: string, status: Status) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task || task.status === status) return;
        // Sending a task back keeps its assigned date (so "overdue by N days" stays true); when and how often is stored separately.
        const extra = status === 'Rework' ? { reworkCount: increment(1), reworkedAt: new Date().toISOString() } : {};
        await updateTask({ id: taskId, status }, extra);
        toast.success(`Task marked as ${status}`);
    }, [tasks, updateTask]);

    const deleteTask = useCallback(async (taskId: string) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        deleteDoc(doc(tasksCol, taskId)).catch(e => toast.error(e.message));
        if (selectedTaskId === taskId) {
            setSelectedTaskId(null);
            setIsDrawerOpen(false);
        }
        toast.success('Task removed');
    }, [tasks, selectedTaskId]);

    const addBrand = useCallback(async (name: string) => {
        const id = uid();
        await setDoc(doc(brandsCol, id), { id, name, createdAt: new Date().toISOString() }).catch(e => toast.error(e.message));
    }, []);
    const deleteBrand = useCallback(async (id: string) => { await deleteDoc(doc(brandsCol, id)).catch(e => toast.error(e.message)); }, []);

    // Rename a brand. Tasks and quotas refer to a brand by its name, so they are renamed with it.
    const updateBrand = useCallback(async (id: string, rawName: string) => {
        const name = rawName.trim();
        const old = brands.find(b => b.id === id);
        if (!old || !name || name === old.name) return;
        if (brands.some(b => b.id !== id && b.name.toLowerCase() === name.toLowerCase())) { toast.error(`A brand called "${name}" already exists`); return; }

        const ops: ((b: WriteBatch) => void)[] = [b => b.update(doc(brandsCol, id), { name, updatedAt: new Date().toISOString() })];
        const affected = tasks.filter(t => t.brand === old.name);
        for (const t of affected) {
            // titles made from the brand ("Old - Static") follow the new name
            const title = t.title.startsWith(old.name + ' - ') ? name + t.title.slice(old.name.length) : t.title;
            ops.push(b => b.update(doc(tasksCol, t.id), { brand: name, title, updatedAt: new Date().toISOString() }));
        }
        for (const q of quotasRef.current.filter(x => x.brandId === old.name)) {
            const newId = `${slug(name)}_${slug(q.scopeId)}`;
            ops.push(b => { b.delete(doc(quotasCol, q.id)); b.set(doc(quotasCol, newId), clean({ ...q, id: newId, brandId: name })); });
        }
        try {
            for (let i = 0; i < ops.length; i += 400) {
                const batch = writeBatch(db);
                ops.slice(i, i + 400).forEach(op => op(batch));
                await batch.commit();
            }
            toast.success(affected.length ? `Renamed to "${name}" (${affected.length} task${affected.length > 1 ? 's' : ''} updated)` : `Renamed to "${name}"`);
        } catch (e) {
            toast.error((e as Error).message);
        }
    }, [brands, tasks]);
    // Add/delete a scope or creative type: saved straight away, with a duplicate-name check
    const addListItem = (col: typeof scopesCol, existing: { name: string }[], name: string, label: string) => {
        const n = name.trim();
        if (!n) return;
        if (existing.some(x => x.name.toLowerCase() === n.toLowerCase())) { toast.error(`${label} "${n}" already exists`); return; }
        const id = uid();
        return setDoc(doc(col, id), { id, name: n, createdAt: new Date().toISOString() }).then(() => toast.success(`${label} "${n}" added`)).catch(e => toast.error(e.message));
    };
    useEffect(() => {
        if (!isAdmin) return;
        for (const [col, list] of [[scopesCol, listDocs.scopes], [typesCol, listDocs.types]] as const) {
            dupeIds(list).forEach(id => deleteDoc(doc(col, id)).catch(() => {}));
        }
    }, [isAdmin, listDocs.scopes, listDocs.types]);
    const addCreativeType = useCallback(async (name: string) => { await addListItem(typesCol, creativeTypes, name, 'Creative type'); }, [creativeTypes]);
    const deleteCreativeType = useCallback(async (id: string) => { await deleteDoc(doc(typesCol, id)).catch(e => toast.error(e.message)); }, []);
    const addScope = useCallback(async (name: string) => { await addListItem(scopesCol, scopes, name, 'Scope'); }, [scopes]);
    const deleteScope = useCallback(async (id: string) => { await deleteDoc(doc(scopesCol, id)).catch(e => toast.error(e.message)); }, []);

    const updateQuota = useCallback(async (quota: Partial<BrandQuota>) => {
        if (!isAdmin) { toast.error('Only admins can change scope targets'); return; }
        if (!quota.brandId || !quota.scopeId) return;
        const id = `${slug(quota.brandId)}_${slug(quota.scopeId)}`;
        const q = quotasRef.current.find(x => x.id === id);
        await setDoc(doc(quotasCol, id), clean(q ? { ...q, ...quota, id } : { targets: {}, ...quota, id } as BrandQuota)).catch(e => toast.error(e.message));
    }, [isAdmin]);
    const deleteQuota = useCallback(async (id: string) => { await deleteDoc(doc(quotasCol, id)).catch(e => toast.error(e.message)); }, []);

    const addComment = useCallback(async (taskId: string, text: string) => {
        const comment = { id: uid(), text, author: user?.name || 'Unknown User', authorAvatar: null, timestamp: new Date().toISOString() };
        // arrayUnion adds just this comment on the server, so a comment written at the same moment by someone else is kept
        updateDoc(doc(tasksCol, taskId), { comments: arrayUnion(comment) }).catch(e => toast.error(e.message));
    }, [user]);

    const registerScrollContainer = useCallback((ref: HTMLDivElement | null) => {
        scrollContainerRef.current = ref;
    }, []);

    const scrollToToday = useCallback(() => {
        const todayEl = document.getElementById('column-today');
        if (todayEl && scrollContainerRef.current) {
            const container = scrollContainerRef.current;
            container.scrollTo({ left: todayEl.offsetLeft - container.offsetLeft - 32, behavior: 'smooth' });
        }
    }, []);

    const scrollByAmount = useCallback((amount: number) => {
        scrollContainerRef.current?.scrollBy({ left: amount, behavior: 'smooth' });
    }, []);

    const filteredTasks = useMemo(() => {
        const days = getUpcomingDays();
        const start = filters.dateRange.start || days[0];
        const end = filters.dateRange.end || days[days.length - 1];
        return tasks.filter(task => {
            if (task.date < start || task.date > end) return false;
            const matchesStatus = filters.status.length === 0 || filters.status.includes(task.status);
            const matchesSearch = !filters.searchQuery ||
                task.title.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
                task.description.toLowerCase().includes(filters.searchQuery.toLowerCase());
            return matchesStatus && matchesSearch;
        });
    }, [tasks, filters.status, filters.searchQuery, filters.dateRange]);

    const contextValue = useMemo(() => ({
        tasks: filteredTasks,
        designers,
        activeDesignerId,
        setActiveDesignerId,
        role,
        user,
        isAdmin,
        canManageLeaves, leaves, addLeave, deleteLeave, leaveOn,
        managers,
        adminNeedsConfirm,
        accessBlocked,
        admins: admins ?? [],
        allDesigners,
        addAdmin,
        removeAdmin,
        addDesigner,
        setDesignerActive,
        googleUser,
        authLoading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        resendVerification,
        refreshVerification,
        chooseRole,
        changeRole,
        logout,
        addTask, setSubtasks,
        updateTaskStatus,
        updateTask,
        deleteTask,
        brands,
        addBrand,
        deleteBrand,
        updateBrand,
        creativeTypes,
        typeChoices,
        addCreativeType,
        deleteCreativeType,
        scopes,
        addScope,
        deleteScope,
        quotas,
        updateQuota,
        deleteQuota,
        addComment,
        selectedTask,
        setSelectedTask: (task: Task | null) => {
            setSelectedTaskId(task?.id ?? null);
            setIsDrawerOpen(!!task);
        },
        isDrawerOpen,
        setIsDrawerOpen,
        isAddTaskOpen,
        setAddTaskOpen,
        newTaskDefaults,
        setNewTaskDefaults,
        isAddDesignerOpen,
        setAddDesignerOpen,
        filters,
        setFilters,
        registerScrollContainer,
        scrollToToday,
        scrollByAmount,
        lastAddedTaskId,
        viewMode,
        setViewMode,
        allTasks: tasks,
        isLoading,
        isSyncing
    }), [
        filteredTasks, designers, activeDesignerId, role, brands, creativeTypes, typeChoices,
        scopes, quotas, selectedTask, setActiveDesignerId, isDrawerOpen, isAddTaskOpen,
        newTaskDefaults, isAddDesignerOpen, filters, lastAddedTaskId,
        viewMode, tasks, isLoading, isSyncing, user, isAdmin, canManageLeaves, leaves, addLeave, deleteLeave, leaveOn, managers, adminNeedsConfirm, accessBlocked, admins, allDesigners, addAdmin, removeAdmin, addDesigner, setDesignerActive, googleUser, authLoading, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword, resendVerification, refreshVerification, chooseRole, changeRole, logout,
        addTask, setSubtasks, updateTaskStatus, updateTask, deleteTask, addBrand,
        deleteBrand, updateBrand, addCreativeType, deleteCreativeType, addScope,
        deleteScope, updateQuota, deleteQuota, addComment,
        registerScrollContainer, scrollToToday, scrollByAmount, setViewMode
    ]);

    return (
        <TaskContext.Provider value={contextValue}>
            {children}
        </TaskContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components -- the provider and its hook belong together
export const useTaskContext = () => {
    const context = useContext(TaskContext);
    if (!context) throw new Error("useTaskContext must be used within TaskProvider");
    return context;
};
