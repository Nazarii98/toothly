/**
 * Pure conversion between the app model (camelCase) and the stored document
 * (snake_case). No Firebase imports, so it can be checked outside the app.
 *
 * Firestore rejects `undefined` anywhere in a document, therefore every `toSnake*`
 * function must return objects without undefined values.
 */
import type {
  AppData,
  CustomCategory,
  GlobalProcedure,
  ToothEvent,
  ToothId,
  ToothRecord,
} from "../types";
import { ALL_TOOTH_IDS } from "../types";

export type RawDoc = Record<string, any>;

function stripUndefined(o: RawDoc): RawDoc {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined),
  );
}

const isObject = (v: any): v is RawDoc =>
  !!v && typeof v === "object" && !Array.isArray(v);

const objects = (v: any): RawDoc[] =>
  Array.isArray(v) ? v.filter(isObject) : [];

// --------------- To Firestore ---------------

export function toSnakeEvent(e: ToothEvent): RawDoc {
  return stripUndefined({
    id: e.id,
    date: e.date,
    status_after: e.statusAfter,
    changed_by: e.changedBy,
    changed_by_email: e.changedByEmail,
    title: e.title,
    notes: e.notes,
    image_uri: e.imageUri,
    category: e.category,
  });
}

export function toSnakeTooth(r: ToothRecord): RawDoc {
  return stripUndefined({
    tooth_id: r.toothId,
    events: r.events.map(toSnakeEvent),
    last_updated: r.lastUpdated,
  });
}

export function toSnakeProcedure(p: GlobalProcedure): RawDoc {
  return stripUndefined({
    id: p.id,
    date: p.date,
    title: p.title,
    notes: p.notes,
    type: p.type,
  });
}

/** Custom statuses and both kinds of custom categories share one shape */
export function toSnakeCustom(c: CustomCategory): RawDoc {
  return stripUndefined({
    id: c.id,
    label: c.label,
    color: c.color,
    archived: c.archived || undefined,
  });
}

export function toSnakeAppData(data: AppData): RawDoc {
  const teeth: RawDoc = {};
  for (const [id, rec] of Object.entries(data.teeth)) {
    teeth[id] = toSnakeTooth(rec);
  }
  return {
    teeth,
    global_procedures: data.globalProcedures.map(toSnakeProcedure),
    custom_statuses: data.customStatuses.map(toSnakeCustom),
    custom_tooth_categories: data.customToothCategories.map(toSnakeCustom),
    custom_global_categories: data.customGlobalCategories.map(toSnakeCustom),
  };
}

// --------------- From Firestore / local storage ---------------

const EPOCH = new Date(0).toISOString();

/** Screens sort by comparing date strings, so a date must always be a string */
const dateOf = (v: any): string => (typeof v === "string" && v ? v : EPOCH);

export function fromSnakeEvent(raw: RawDoc): ToothEvent {
  return stripUndefined({
    id: String(raw.id),
    date: dateOf(raw.date),
    statusAfter: raw.status_after || raw.statusAfter || undefined,
    changedBy: raw.changed_by || raw.changedBy || undefined,
    changedByEmail: raw.changed_by_email || raw.changedByEmail || undefined,
    title: raw.title || undefined,
    notes: raw.notes || undefined,
    imageUri: raw.image_uri || raw.imageUri || undefined,
    category: raw.category || undefined,
  }) as ToothEvent;
}

// The earliest records stored a tooth status where the category is now
const STATUS_TO_CATEGORY: Record<string, string> = {
  healthy: "checkup",
  cavity: "treatment",
  crown: "treatment",
  filled: "filling",
  extracted: "extraction",
};

const legacyStatusHistory = (raw: RawDoc) =>
  objects(raw.status_history ?? raw.statusHistory);
const legacyCurrentStatus = (raw: RawDoc) =>
  raw.current_status || raw.currentStatus;

/** A record that still holds its data in fields used before `events` */
export function isLegacyTooth(raw: RawDoc | undefined): boolean {
  return (
    !!raw &&
    objects(raw.events).length === 0 &&
    (objects(raw.changes).length > 0 ||
      legacyStatusHistory(raw).length > 0 ||
      !!legacyCurrentStatus(raw))
  );
}

/**
 * Reads a tooth record in any stored format: the current `events`, or the legacy
 * `changes` + `status_history` + `current_status` (camelCase in local storage), which
 * are merged into one events list.
 */
export function fromSnakeTooth(raw: RawDoc, id: ToothId): ToothRecord {
  const lastUpdated = raw.last_updated ?? raw.lastUpdated;
  let events: ToothEvent[];
  if (isLegacyTooth(raw)) {
    events = legacyStatusHistory(raw).map((s, i) =>
      fromSnakeEvent({
        id: s.id ?? `legacy-status-${id}-${i}`,
        date: s.date,
        status_after: s.status,
        changed_by: s.changed_by ?? s.changedBy,
        changed_by_email: s.changed_by_email ?? s.changedByEmail,
      }),
    );
    const currentStatus = legacyCurrentStatus(raw);
    if (events.length === 0 && currentStatus) {
      events.push(
        fromSnakeEvent({
          id: `legacy-current-${id}`,
          date: lastUpdated,
          status_after: currentStatus,
        }),
      );
    }
    objects(raw.changes).forEach((c, i) =>
      events.push(
        fromSnakeEvent({
          ...c,
          id: c.id ?? `legacy-change-${id}-${i}`,
          category: STATUS_TO_CATEGORY[c.status] ?? c.status,
        }),
      ),
    );
  } else {
    events = objects(raw.events).map((e, i) =>
      fromSnakeEvent({ ...e, id: e.id ?? `legacy-event-${id}-${i}` }),
    );
  }
  return stripUndefined({
    toothId: raw.tooth_id ?? raw.toothId ?? id,
    events: newestFirst(uniqueById(events)),
    lastUpdated,
  }) as ToothRecord;
}

function fromSnakeProcedure(raw: RawDoc): GlobalProcedure {
  return stripUndefined({
    id: String(raw.id),
    date: dateOf(raw.date),
    title: raw.title ?? "",
    notes: raw.notes || undefined,
    type: raw.type || "other",
  }) as GlobalProcedure;
}

function fromSnakeCustom(raw: RawDoc): CustomCategory {
  return stripUndefined({
    id: String(raw.id),
    label: String(raw.label ?? ""),
    color: typeof raw.color === "string" ? raw.color : "#9E9E9E",
    archived: raw.archived === true || undefined,
  }) as CustomCategory;
}

/** Accepts the stored snake_case document as well as camelCase local/exported data */
export function fromSnakeAppData(raw: RawDoc): AppData {
  const teeth = getDefaultData().teeth;
  for (const [id, rec] of Object.entries(raw.teeth ?? {})) {
    if (isObject(rec)) teeth[id] = fromSnakeTooth(rec, id);
  }
  const customs = (snake: any, camel: any) =>
    uniqueById(objects(snake ?? camel).map(fromSnakeCustom));
  return {
    teeth,
    globalProcedures: newestFirst(
      uniqueById(
        objects(raw.global_procedures ?? raw.globalProcedures).map(
          fromSnakeProcedure,
        ),
      ),
    ),
    customStatuses: customs(raw.custom_statuses, raw.customStatuses),
    customToothCategories: customs(
      raw.custom_tooth_categories,
      raw.customToothCategories,
    ),
    customGlobalCategories: customs(
      raw.custom_global_categories,
      raw.customGlobalCategories,
    ),
  };
}

export function getDefaultData(): AppData {
  const teeth: Record<ToothId, ToothRecord> = {};
  for (const id of ALL_TOOTH_IDS) teeth[id] = { toothId: id, events: [] };
  return {
    teeth,
    globalProcedures: [],
    customStatuses: [],
    customToothCategories: [],
    customGlobalCategories: [],
  };
}

// --------------- Lists ---------------

/**
 * Two people editing the same entry at the same moment can leave two versions of it
 * in the stored array (see dataWrites.ts). The later one in the array wins.
 */
function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of items) byId.set(item.id, item);
  return byId.size === items.length ? items : [...byId.values()];
}

/** Creation time embedded in generated ids, e.g. "ev-1735000000000-abc" */
function createdAt(id: string): number {
  return Number(/\d{13}/.exec(id)?.[0] ?? 0);
}

/** Newest first; entries with the same date are ordered by creation time */
export function newestFirst<T extends { id: string; date: string }>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) ||
      createdAt(b.id) - createdAt(a.id),
  );
}
