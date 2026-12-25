import { fromSnakeAppData } from "../store/serialization";
import {
  ALL_TOOTH_IDS,
  type AppData,
  type CustomCategory,
  type ExportedProfile,
  type ToothEvent,
} from "../types";
import {
  isBirthDate,
  parseChildTeeth,
  type Birth,
  type ChildTeeth,
} from "./dentition";
import { isMilkTooth, MILK_TOOTH_IDS } from "./teeth";

const VERSION = 1;
/** Older apps drop milk teeth on import, so they must refuse such a file. */
const VERSION_WITH_CHILD = 2;

export function exportVersion(
  data: AppData,
  child: ChildTeeth | undefined,
): number {
  const hasMilkRecords = Object.entries(data.teeth).some(
    ([id, record]) => isMilkTooth(id) && record.events.length > 0,
  );
  return child || hasMilkRecords ? VERSION_WITH_CHILD : VERSION;
}

type Raw = Record<string, unknown>;

export interface ParsedProfile {
  profile: Omit<ExportedProfile, "child" | "birthDate">;
  birth?: Birth;
  /** Entries that could not be read (no valid date, unknown tooth, ...). */
  skipped: number;
}

const EPOCH = new Date(0).toISOString();

function isObject(v: unknown): v is Raw {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined;
}

function isoDate(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  // A date without time would be read as UTC midnight and could shift the day.
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00` : s);
  const iso = Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  // The reader below replaces a missing date with the epoch.
  return iso === EPOCH ? undefined : iso;
}

function cleanCustom(items: CustomCategory[]): CustomCategory[] {
  return items
    .filter((c) => c.label.trim())
    .map((c) => ({
      ...c,
      color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#9E9E9E",
    }));
}

/**
 * Validates an exported profile; older formats are converted by the same code
 * that reads stored documents. Returns null when the text is not an export.
 */
export function parseExportedProfile(json: string): ParsedProfile | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  if (!isObject(raw)) return null;
  const { version } = raw;
  if (version !== VERSION && version !== VERSION_WITH_CHILD) return null;
  const source = raw.data;
  if (!isObject(source) || !isObject(source.teeth)) return null;

  const exportedAt = isoDate(raw.exportedAt) ?? new Date().toISOString();
  const procedures = Array.isArray(source.globalProcedures)
    ? source.globalProcedures.map((p: unknown, i) =>
        isObject(p) ? { ...p, id: p.id ?? `imported-${i}` } : p,
      )
    : [];
  const read = fromSnakeAppData({ ...source, globalProcedures: procedures });
  let skipped = 0;

  const cleanEvent = (e: ToothEvent): ToothEvent | null => {
    const date =
      isoDate(e.date) ??
      // The oldest exports had only a current status, sometimes without a date.
      (e.id.startsWith("legacy-current-") ? exportedAt : undefined);
    const title = str(e.title);
    const notes = str(e.notes);
    const statusAfter = str(e.statusAfter);
    // Records are recognised by their category, so each one needs it.
    const category = str(e.category) ?? (title || notes ? "other" : undefined);
    if (!date || (!statusAfter && !category)) {
      skipped++;
      return null;
    }
    return { ...e, date, title, notes, statusAfter, category };
  };

  const teeth: AppData["teeth"] = {};
  for (const id of [...ALL_TOOTH_IDS, ...MILK_TOOTH_IDS]) {
    const record = read.teeth[id];
    if (!record) continue;
    teeth[id] = {
      toothId: id,
      events: record.events
        .map(cleanEvent)
        .filter((e): e is ToothEvent => !!e)
        .sort((a, b) => b.date.localeCompare(a.date)),
      lastUpdated: isoDate(record.lastUpdated),
    };
  }
  for (const id of Object.keys(source.teeth)) {
    if (!teeth[id]) skipped++;
  }

  const globalProcedures: AppData["globalProcedures"] = [];
  for (const p of read.globalProcedures) {
    const date = isoDate(p.date);
    if (!date) {
      skipped++;
      continue;
    }
    globalProcedures.push({
      ...p,
      date,
      title: str(p.title) ?? "",
      notes: str(p.notes),
      type: str(p.type) ?? "other",
    });
  }

  const child = isObject(raw.child)
    ? parseChildTeeth(raw.child.birthDate, raw.child.start)
    : undefined;
  if (raw.child && !child) skipped++;
  const birth =
    child ??
    (isBirthDate(raw.birthDate) ? { birthDate: raw.birthDate } : undefined);

  return {
    profile: {
      version,
      profileName: str(raw.profileName)?.trim() ?? "",
      exportedAt,
      data: {
        teeth,
        globalProcedures,
        customStatuses: cleanCustom(read.customStatuses),
        customToothCategories: cleanCustom(read.customToothCategories),
        customGlobalCategories: cleanCustom(read.customGlobalCategories),
      },
    },
    birth,
    skipped,
  };
}
