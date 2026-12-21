import {onRequest} from "firebase-functions/v2/https";
import {defineSecret} from "firebase-functions/params";
import {initializeApp} from "firebase-admin/app";
import {
  getFirestore, FieldValue, DocumentData,
} from "firebase-admin/firestore";
initializeApp();
const db = getFirestore();
const SECRET = defineSecret("BASECAMP_SECRET");
const CLIENT_ID = defineSecret("BASECAMP_CLIENT_ID");
const CLIENT_SECRET = defineSecret("BASECAMP_CLIENT_SECRET");
// first refresh token; Basecamp hands out a new one on every refresh,
// which is kept in secrets/basecamp (clients can't read that collection)
const REFRESH_TOKEN = defineSecret("BASECAMP_REFRESH_TOKEN");
// Basecamp wants an app name and a contact: set it in functions/.env
const UA = process.env.BASECAMP_USER_AGENT || "Designer Board Sync";

const norm = (s: unknown) =>
  String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const uid = () => Math.random().toString(36).slice(2, 11);

// Basecamp rich text -> plain text; attached files become links.
const toText = (html: unknown) => String(html ?? "")
  .replace(/<bc-attachment([^>]*)>[\s\S]*?<\/bc-attachment>/gi, (m, a) => {
    if (/vnd\.basecamp\.mention/.test(a)) return m; // @name: keep the name
    const at = (k: string) => new RegExp(`${k}="([^"]*)"`).exec(a)?.[1];
    const url = at("href") || at("url");
    return url ? `\n📎 ${at("filename") ?? "attachment"}: ${url}\n` : "";
  })
  .replace(/<br\s*\/?>|<\/(div|p|li|h\d)>/gi, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&")
  .replace(/\n{3,}/g, "\n\n").trim();

let access: {token: string, until: number} | null = null;
// Access token for the Basecamp API, refreshed when it runs out.
const bcToken = async () => {
  if (access && access.until > Date.now()) return access.token;
  const ref = db.doc("secrets/basecamp");
  const saved = (await ref.get()).data()?.refreshToken;
  const r = await fetch("https://launchpad.37signals.com/authorization/token", {
    method: "POST",
    headers: {"User-Agent": UA},
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: saved || REFRESH_TOKEN.value(),
      client_id: CLIENT_ID.value(), client_secret: CLIENT_SECRET.value(),
    }),
  });
  if (!r.ok) throw new Error(`Basecamp token ${r.status} ${await r.text()}`);
  const j = await r.json();
  if (j.refresh_token) await ref.set({refreshToken: j.refresh_token});
  access = {
    token: j.access_token,
    until: Date.now() + ((j.expires_in ?? 3600) - 300) * 1000,
  };
  return access.token;
};

// The full to-do (the webhook leaves out assignees and dates).
const getTodo = async (url: string) => {
  const r = await fetch(url, {
    headers: {"Authorization": `Bearer ${await bcToken()}`, "User-Agent": UA},
  });
  if (!r.ok) throw new Error(`Basecamp todo ${r.status}`);
  return r.json();
};

const live = (docs: DocumentData[]) =>
  docs.filter((x) => !x.deleted && x.active !== false);
// The entry whose name is `text`, else (contains) the longest name in it.
const pick = (list: DocumentData[], text: string, contains = true) => {
  const t = norm(text);
  return list.find((x) => norm(x.name) === t) ?? (contains ? list
    .filter((x) => norm(x.name).length > 2 && t.includes(norm(x.name)))
    .sort((a, b) => b.name.length - a.name.length)[0] : undefined);
};

// Words in a to-do title -> the board's creative type, first match wins.
// ponytail: keyword guess; when nothing fits the type stays empty and is
// picked on the board. Add a line here for a new type or a new word.
const TYPE_WORDS: [RegExp, string][] = [
  [/(adapt|resiz).*reel|reel.*(adapt|resiz)/, "Resize: AD Reel Adapts"],
  [/adapt|resiz/, "Resize: AD Creative Adapts"],
  [/podcast/, "Video: Full Podcast Reel"],
  [/\bads?\b.*reel|reel.*\bads?\b/, "Video: AD Reel"],
  [/reel.*(1\s*min|60\s*s)|(1\s*min|60\s*s).*reel/, "Video: SM Reel 1 Min"],
  [/youtube|yt video|long video/, "Video: YouTube 10 Min Video"],
  [/reel|video|motion|animat/, "Video: SM Reel 15 Sec"],
  [/carousel|swipe|grid/, "Static: SM Carousel"],
  [/thumbnail/, "Static: YT Thumbnails"],
  [/logo/, "Static: Logo Design"],
  [/lollipop/, "Static: Lollipop Design"],
  [/banner/, "Static: Banner Design"],
  [/packag/, "Static: Packaging Design"],
  [/brochure/, "Print: Brochure Design"],
  [/hoarding/, "Print: Hoardings"],
  [/standee/, "Print: Standee Design"],
  [/static|post|creative|poster/, "Static: SM Creative"],
];
// A type named in full wins; else the keyword rules (only types that exist).
const guessType = (types: DocumentData[], text: string) => {
  const named = types.find((x) => norm(x.name).length > 5 &&
    norm(text).includes(norm(x.name)));
  if (named) return named.name;
  const t = text.toLowerCase();
  for (const [re, name] of TYPE_WORDS) {
    if (!re.test(t)) continue;
    const hit = types.find((x) => norm(x.name) === norm(name));
    if (hit) return hit.name;
  }
  return undefined;
};

// Board designer for a Basecamp person: full name, else unique first name.
const findDesigner = (designers: DocumentData[], person?: {name?: string}) => {
  const exact = pick(designers, person?.name ?? "", false);
  if (exact) return exact;
  const first = (s: unknown) => norm(String(s ?? "").split(/\s+/)[0]);
  const f = first(person?.name);
  const hits = designers.filter((d) => first(d.name) === f);
  return f && hits.length === 1 ? hits[0] : undefined;
};

// A to-do assigned to a designer becomes a task on their board.
const createTasks = async (
  todoUrl: string, existing: DocumentData[], creator: DocumentData,
) => {
  const todo = await getTodo(todoUrl);
  const [ds, bs, ts, ss] = await Promise.all(
    ["designers", "brands", "creativeTypes", "scopes"]
      .map(async (c) => live((await db.collection(c).get()).docs
        .map((d) => d.data()))));
  const title = String(todo.content ?? todo.title ?? "").trim();
  const brand = pick(bs, todo.bucket?.name ?? "")?.name ??
    todo.bucket?.name;
  // the to-do's list name often says the kind too ("Reels - Dec")
  const type = guessType(ts, `${title} ${todo.parent?.title ?? ""}`);
  const scope = (ss.find((s) => s.name === "Social Media") ?? ss[0])?.name;
  const date = todo.due_on || todo.starts_on ||
    new Date().toLocaleDateString("en-CA", {timeZone: "Asia/Kolkata"});
  for (const person of todo.assignees ?? []) {
    const designer = findDesigner(ds, person);
    if (!designer) continue; // not a designer (e.g. an account manager)
    if (existing.some((t) => t.designerId === designer.id)) continue;
    const id = uid();
    const now = new Date().toISOString();
    await db.doc(`tasks/${id}`).set({
      id, title, description: toText(todo.description),
      link: todo.app_url, status: "Pending", date,
      designerId: designer.id,
      ...(brand && {brand}), ...(type && {creativeType: type}),
      ...(scope && {scope}),
      assignedBy: creator?.name ?? null,
      assignedByAvatar: creator?.avatar_url ?? null,
      subtasks: 1, createdAt: now, updatedAt: now,
    });
    console.log(`created ${id} for ${designer.name}: ${title}`);
  }
};

export const basecampWebhook = onRequest(
  // Cloud Run invoker IAM check is disabled (org policy blocks
  // allUsers); the ?key= secret is the lock
  {secrets: [SECRET, CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN]},
  async (req, res) => {
    if (!SECRET.value() || req.query.key !== SECRET.value()) {
      res.status(403).end(); return;
    } // only Basecamp knows the URL
    const {kind, recording, creator} = req.body ?? {};
    // to-do events: the to-do is the recording;
    // comment events: the to-do is the comment's parent
    const isComment = kind === "comment_created";
    const rawId = isComment ? recording?.parent?.id : recording?.id;
    if (!rawId) {
      res.status(200).end(); return;
    }
    const todoId = String(rawId);

    // tasks store the Basecamp link in `link` or `description`,
    // e.g. .../todos/10497698185
    // exact ID only: /todos/1 must not match /todos/10560613272
    if (!/^\d{6,}$/.test(todoId)) {
      res.status(200).end(); return;
    }
    const exact = new RegExp(`/todos/${todoId}(?!\\d)`);
    const all = await db.collection("tasks").get();
    const matches = all.docs.filter((d) => {
      const t = d.data();
      return !t.deleted && exact.test(`${t.link} ${t.description}`);
    });

    console.log(`${kind} todo ${todoId}: ${matches.length} task(s)`);
    const now = new Date().toISOString();
    try {
      if (kind === "todo_created" || kind === "todo_assignment_changed") {
        await createTasks(recording.url, matches.map((d) => d.data()),
          creator);
      } else if (kind === "todo_rescheduled" && matches.length) {
        // new due date in Basecamp -> same date on the board
        const todo = await getTodo(recording.url);
        const date = todo.due_on || todo.starts_on;
        for (const d of matches) {
          const t = d.data();
          if (!date || t.status === "Approved" || t.date === date) continue;
          await d.ref.update({
            date, updatedAt: now,
            ...(!t.originalDate && {originalDate: t.date}),
          });
        }
      }
    } catch (e) {
      console.error(e); // still 200: Basecamp would otherwise retry
    }

    for (const d of matches) {
      const t = d.data();
      if (kind === "todo_completed") {
        if (t.status === "Approved") continue; // nothing to change
        // remember the state before approval, so unticking can put it back.
        // doneAt is the day the work counts in the Daily Log; kept if set
        await d.ref.update({
          status: "Approved", updatedAt: now, doneAt: t.doneAt || now,
          basecampPrev: {status: t.status, doneAt: t.doneAt ?? null},
        });
      } else if (kind === "todo_uncompleted") {
        if (t.status !== "Approved") continue; // changed since: leave it
        // back to the state saved at approval; approved some other way
        // (no saved state) -> back to In review
        const prev = t.basecampPrev ?? {status: "Pending Approval",
          doneAt: t.doneAt ?? null};
        await d.ref.update({
          status: prev.status, updatedAt: now,
          doneAt: prev.doneAt ?? FieldValue.delete(),
          basecampPrev: FieldValue.delete(),
        });
      } else if (isComment) {
        const text = toText(recording.content);
        // feedback on work in review sends it back to the designer:
        // "rework" in the comment -> Rework, anything else -> Changes.
        // Not for the designer's own comments or an approval note.
        let sendBack = t.status === "Pending Approval" && !/approv/i.test(text);
        if (sendBack) {
          const own = (await db.doc(`designers/${t.designerId}`).get()).data();
          if (own && findDesigner([own], creator)) sendBack = false;
        }
        const rework = /\brework/i.test(text);
        await d.ref.update({
          comments: FieldValue.arrayUnion({
            id: String(recording.id), text,
            author: `${creator?.name ?? "Basecamp"} (Basecamp)`,
            authorAvatar: creator?.avatar_url ?? null,
            timestamp: recording.created_at,
          }),
          ...(sendBack && {
            status: rework ? "Rework" : "Changes", updatedAt: now,
            doneAt: FieldValue.delete(),
            ...(rework && {
              reworkCount: FieldValue.increment(1), reworkedAt: now,
            }),
          }),
        });
      }
    }
    res.status(200).end();
  });
