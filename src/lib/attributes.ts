// ক্যাটাগরি অ্যাট্রিবিউটের ধরন ও সার্ভার/ক্লায়েন্ট উভয় জায়গায় ব্যবহৃত ভ্যালিডেশন।
// কোনো ইনপুট টাইপ এখানে hardcode করা নেই — সবই DB-এর CategoryAttribute থেকে আসে।

export const ATTRIBUTE_INPUT_TYPES = [
  "TEXT",
  "NUMBER",
  "DROPDOWN",
  "MULTI_SELECT",
  "BOOLEAN",
  "COLOR",
  "DATE",
  "MEASUREMENT",
] as const;

export type AttributeInputType = (typeof ATTRIBUTE_INPUT_TYPES)[number];

export const ATTRIBUTE_INPUT_TYPE_LABELS: Record<AttributeInputType, string> = {
  TEXT: "টেক্সট",
  NUMBER: "সংখ্যা",
  DROPDOWN: "ড্রপডাউন (একটি বাছাই)",
  MULTI_SELECT: "মাল্টি-সিলেক্ট (একাধিক বাছাই)",
  BOOLEAN: "হ্যাঁ / না",
  COLOR: "কালার",
  DATE: "তারিখ",
  MEASUREMENT: "মাপ (সংখ্যা + একক)",
};

export function isAttributeInputType(value: string): value is AttributeInputType {
  return (ATTRIBUTE_INPUT_TYPES as readonly string[]).includes(value);
}

export type AttributeOptionData = {
  id: string;
  label: string;
  value: string;
  sortOrder?: number;
};

export type AttributeData = {
  id: string;
  name: string;
  displayName: string;
  inputType: string;
  isRequired: boolean;
  isFilterable?: boolean;
  isVisible: boolean;
  defaultValue: string | null;
  validationConfig?: unknown;
  sortOrder?: number;
  options: AttributeOptionData[];
};

export type AttributeValidationConfig = {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  units?: string[];
};

export function readValidationConfig(raw: unknown): AttributeValidationConfig {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const cfg: AttributeValidationConfig = {};
  if (typeof obj.min === "number" && Number.isFinite(obj.min)) cfg.min = obj.min;
  if (typeof obj.max === "number" && Number.isFinite(obj.max)) cfg.max = obj.max;
  if (typeof obj.minLength === "number" && Number.isFinite(obj.minLength)) cfg.minLength = obj.minLength;
  if (typeof obj.maxLength === "number" && Number.isFinite(obj.maxLength)) cfg.maxLength = obj.maxLength;
  if (typeof obj.pattern === "string" && obj.pattern.trim()) cfg.pattern = obj.pattern.trim();
  if (Array.isArray(obj.units)) {
    const units = obj.units.filter((u): u is string => typeof u === "string" && u.trim().length > 0).map((u) => u.trim());
    if (units.length) cfg.units = units;
  }
  return cfg;
}

export type ParsedAttributeValue = {
  attributeId: string;
  optionId: string | null;
  value: string;
};

export type ParseAttributesResult = {
  ok: boolean;
  errors: Record<string, string[]>;
  values: ParsedAttributeValue[];
};

/** ফর্ম ফিল্ডের নাম: attr_<attributeId> */
export function attributeFieldKey(attributeId: string) {
  return `attr_${attributeId}`;
}

/** MULTI_SELECT-এর সংরক্ষিত মান (JSON অ্যারে) পড়া; পুরোনো comma স্ট্রিং-ও সাপোর্ট করে */
export function parseMultiValue(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v));
  } catch {
    /* comma স্ট্রিং */
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** MEASUREMENT-এর সংরক্ষিত মান "12 kg" → { amount: "12", unit: "kg" } */
export function splitMeasurement(raw: string | null | undefined): { amount: string; unit: string } {
  const text = (raw ?? "").trim();
  if (!text) return { amount: "", unit: "" };
  const match = text.match(/^(-?\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return { amount: text, unit: "" };
  return { amount: match[1], unit: match[2] ?? "" };
}

export const MEASUREMENT_DEFAULT_UNITS = ["kg", "g", "cm", "inch", "mm", "pcs"];

function isValidDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * ফর্মের ডেটা থেকে প্রতিটি অ্যাট্রিবিউটের মান বের করে ও যাচাই করে।
 * ভুলের চাবি: attr_<attributeId> — যাতে UI-তে সেই ইনপুটের নিচেই দেখানো যায়।
 */
export function parseAttributeValues(
  attributes: AttributeData[],
  formData: FormData
): ParseAttributesResult {
  const errors: Record<string, string[]> = {};
  const values: ParsedAttributeValue[] = [];

  for (const attr of attributes) {
    const key = attributeFieldKey(attr.id);
    const label = attr.displayName || attr.name;
    const type = isAttributeInputType(attr.inputType) ? attr.inputType : "TEXT";
    const cfg = readValidationConfig(attr.validationConfig);
    const rawList = formData.getAll(key);
    let raw = String(rawList.length ? rawList[rawList.length - 1] : "").trim();
    const fail = (message: string) => {
      errors[key] = [message];
    };

    switch (type) {
      case "TEXT": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} আবশ্যক`);
          break;
        }
        if (cfg.minLength != null && raw.length < cfg.minLength) {
          fail(`${label} কমপক্ষে ${cfg.minLength} অক্ষরের হতে হবে`);
          break;
        }
        if (cfg.maxLength != null && raw.length > cfg.maxLength) {
          fail(`${label} সর্বোচ্চ ${cfg.maxLength} অক্ষরের হতে পারে`);
          break;
        }
        if (cfg.pattern) {
          try {
            if (!new RegExp(cfg.pattern).test(raw)) {
              fail(`${label}-এর ফরম্যাট সঠিক নয়`);
              break;
            }
          } catch {
            /* অবৈধ regex উপেক্ষা */
          }
        }
        values.push({ attributeId: attr.id, optionId: null, value: raw });
        break;
      }

      case "NUMBER": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} আবশ্যক`);
          break;
        }
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          fail(`${label} একটি সংখ্যা হতে হবে`);
          break;
        }
        if (cfg.min != null && num < cfg.min) {
          fail(`${label} কমপক্ষে ${cfg.min} হতে হবে`);
          break;
        }
        if (cfg.max != null && num > cfg.max) {
          fail(`${label} সর্বোচ্চ ${cfg.max} হতে পারে`);
          break;
        }
        values.push({ attributeId: attr.id, optionId: null, value: String(num) });
        break;
      }

      case "DROPDOWN": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} নির্বাচন করুন`);
          break;
        }
        // মান হলো optionId; পুরোনো/হাতে পাঠানো value-ও গ্রহণ করা হয়
        const option =
          attr.options.find((o) => o.id === raw) ??
          attr.options.find((o) => o.value === raw);
        if (!option) {
          fail(`${label}-এর জন্য সঠিক অপশন নির্বাচন করুন`);
          break;
        }
        values.push({ attributeId: attr.id, optionId: option.id, value: option.value });
        break;
      }

      case "MULTI_SELECT": {
        const picked = rawList
          .flatMap((entry) => String(entry).split(","))
          .map((s) => s.trim())
          .filter(Boolean);
        if (picked.length === 0) {
          if (attr.isRequired) fail(`${label} থেকে অন্তত একটি নির্বাচন করুন`);
          break;
        }
        const chosen: AttributeOptionData[] = [];
        const unknown: string[] = [];
        for (const item of picked) {
          const option =
            attr.options.find((o) => o.id === item) ??
            attr.options.find((o) => o.value === item);
          if (option) {
            if (!chosen.some((c) => c.id === option.id)) chosen.push(option);
          } else unknown.push(item);
        }
        if (unknown.length > 0 || chosen.length === 0) {
          fail(`${label}-এর জন্য সঠিক অপশন নির্বাচন করুন`);
          break;
        }
        values.push({
          attributeId: attr.id,
          optionId: null,
          value: JSON.stringify(chosen.map((o) => o.value)),
        });
        break;
      }

      case "BOOLEAN": {
        const truthy = raw === "true" || raw === "on" || raw === "1";
        values.push({ attributeId: attr.id, optionId: null, value: truthy ? "true" : "false" });
        break;
      }

      case "COLOR": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} আবশ্যক`);
          break;
        }
        if (raw.startsWith("#") && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
          fail(`${label}-এ সঠিক হেক্স কালার দিন (যেমন #ff0000)`);
          break;
        }
        if (cfg.pattern) {
          try {
            if (!new RegExp(cfg.pattern).test(raw)) {
              fail(`${label}-এর ফরম্যাট সঠিক নয়`);
              break;
            }
          } catch {
            /* ignore */
          }
        }
        values.push({ attributeId: attr.id, optionId: null, value: raw });
        break;
      }

      case "DATE": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} আবশ্যক`);
          break;
        }
        if (!isValidDateString(raw)) {
          fail(`${label}-এ সঠিক তারিখ দিন`);
          break;
        }
        values.push({ attributeId: attr.id, optionId: null, value: raw });
        break;
      }

      case "MEASUREMENT": {
        if (!raw) {
          if (attr.isRequired) fail(`${label} আবশ্যক`);
          break;
        }
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          fail(`${label} একটি সংখ্যা হতে হবে`);
          break;
        }
        if (cfg.min != null && num < cfg.min) {
          fail(`${label} কমপক্ষে ${cfg.min} হতে হবে`);
          break;
        }
        if (cfg.max != null && num > cfg.max) {
          fail(`${label} সর্বোচ্চ ${cfg.max} হতে পারে`);
          break;
        }
        const unit = String(formData.get(`${key}__unit`) ?? "").trim();
        const allowedUnits = cfg.units?.length ? cfg.units : MEASUREMENT_DEFAULT_UNITS;
        if (unit && !allowedUnits.includes(unit)) {
          fail(`${label}-এর একক সঠিক নয়`);
          break;
        }
        values.push({
          attributeId: attr.id,
          optionId: null,
          value: unit ? `${num} ${unit}` : String(num),
        });
        break;
      }
    }
  }

  return { ok: Object.keys(errors).length === 0, errors, values };
}
