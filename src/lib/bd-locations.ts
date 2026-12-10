export const BD_DIVISIONS = [
  "ঢাকা",
  "চট্টগ্রাম",
  "রাজশাহী",
  "খুলনা",
  "বরিশাল",
  "সিলেট",
  "রংপুর",
  "ময়মনসিংহ",
] as const;

export const BD_DISTRICTS: Record<string, string[]> = {
  ঢাকা: ["ঢাকা", "গাজীপুর", "নারায়ণগঞ্জ", "কিশোরগঞ্জ", "মানিকগঞ্জ", "মুন্সিগঞ্জ", "নরসিংদী", "টাঙ্গাইল", "ফরিদপুর", "গোপালগঞ্জ", "মাদারীপুর", "রাজবাড়ী", "শরীয়তপুর"],
  চট্টগ্রাম: ["চট্টগ্রাম", "কক্সবাজার", "রাঙ্গামাটি", "বান্দরবান", "খাগড়াছড়ি", "ফেনী", "নোয়াখালী", "লক্ষ্মীপুর", "কুমিল্লা", "ব্রাহ্মণবাড়িয়া", "চাঁদপুর"],
  রাজশাহী: ["রাজশাহী", "নাটোর", "নওগাঁ", "চাঁপাইনবাবগঞ্জ", "পাবনা", "সিরাজগঞ্জ", "বগুড়া", "জয়পুরহাট"],
  খুলনা: ["খুলনা", "বাগেরহাট", "সাতক্ষীরা", "যশোর", "মাগুরা", "নড়াইল", "ঝিনাইদহ", "কুষ্টিয়া", "চুয়াডাঙ্গা", "মেহেরপুর"],
  বরিশাল: ["বরিশাল", "পটুয়াখালী", "ভোলা", "বরগুনা", "পিরোজপুর", "ঝালকাঠি"],
  সিলেট: ["সিলেট", "মৌলভীবাজার", "হবিগঞ্জ", "সুনামগঞ্জ"],
  রংপুর: ["রংপুর", "দিনাজপুর", "কুড়িগ্রাম", "গাইবান্ধা", "নীলফামারী", "পঞ্চগড়", "ঠাকুরগাঁও", "লালমনিরহাট"],
  ময়মনসিংহ: ["ময়মনসিংহ", "জামালপুর", "নেত্রকোনা", "শেরপুর"],
};

export function districtsFor(division: string | null | undefined): string[] {
  if (!division) return [];
  return BD_DISTRICTS[division] ?? [];
}

// English -> Bengali division name map (case-insensitive lookup helper)
export const DIVISION_EN_TO_BN: Record<string, string> = {
  dhaka: "ঢাকা",
  chittagong: "চট্টগ্রাম",
  chattogram: "চট্টগ্রাম",
  rajshahi: "রাজশাহী",
  khulna: "খুলনা",
  barisal: "বরিশাল",
  barishal: "বরিশাল",
  sylhet: "সিলেট",
  rangpur: "রংপুর",
  mymensingh: "ময়মনসিংহ",
};

export const DISTRICT_EN_TO_BN: Record<string, string> = {
  dhaka: "ঢাকা", gazipur: "গাজীপুর", narayanganj: "নারায়ণগঞ্জ",
  kishoreganj: "কিশোরগঞ্জ", manikganj: "মানিকগঞ্জ", munshiganj: "মুন্সিগঞ্জ",
  narsingdi: "নরসিংদী", tangail: "টাঙ্গাইল", faridpur: "ফরিদপুর", gopalganj: "গোপালগঞ্জ",
  madaripur: "মাদারীপুর", rajbari: "রাজবাড়ী", shariatpur: "শরীয়তপুর",
  chittagong: "চট্টগ্রাম", chattogram: "চট্টগ্রাম", "cox's bazar": "কক্সবাজার", "coxs bazar": "কক্সবাজার",
  rangamati: "রাঙ্গামাটি", bandarban: "বান্দরবান", khagrachhari: "খাগড়াছড়ি",
  feni: "ফেনী", noakhali: "নোয়াখালী", lakshmipur: "লক্ষ্মীপুর", comilla: "কুমিল্লা",
  brahmanbaria: "ব্রাহ্মণবাড়িয়া", chandpur: "চাঁদপুর",
  rajshahi: "রাজশাহী", natore: "নাটোর", naogaon: "নওগাঁ", chapainawabganj: "চাঁপাইনবাবগঞ্জ",
  pabna: "পাবনা", sirajganj: "সিরাজগঞ্জ", bogra: "বগুড়া", bogura: "বগুড়া", joypurhat: "জয়পুরহাট",
  khulna: "খুলনা", bagerhat: "বাগেরহাট", satkhira: "সাতক্ষীরা", jessore: "যশোর", jashore: "যশোর",
  magura: "মাগুরা", narail: "নড়াইল", jhenaidah: "ঝিনাইদহ", kushtia: "কুষ্টিয়া",
  chuadanga: "চুয়াডাঙ্গা", meherpur: "মেহেরপুর",
  barisal: "বরিশাল", barishal: "বরিশাল", patuakhali: "পটুয়াখালী", bhola: "ভোলা",
  barguna: "বরগুনা", pirojpur: "পিরোজপুর", jhalokati: "ঝালকাঠি",
  sylhet: "সিলেট", moulvibazar: "মৌলভীবাজার", habiganj: "হবিগঞ্জ", sunamganj: "সুনামগঞ্জ",
  rangpur: "রংপুর", dinajpur: "দিনাজপুর", kurigram: "কুড়িগ্রাম", gaibandha: "গাইবান্ধা",
  nilphamari: "নীলফামারী", panchagarh: "পঞ্চগড়", thakurgaon: "ঠাকুরগাঁও", lalmonirhat: "লালমনিরহাট",
  mymensingh: "ময়মনসিংহ", jamalpur: "জামালপুর", netrokona: "নেত্রকোনা", sherpur: "শেরপুর",
};

export function toBnDivision(en: string | null | undefined): string | null {
  if (!en) return null;
  const key = en.toLowerCase().replace(/\s*division\s*/i, "").trim();
  return DIVISION_EN_TO_BN[key] ?? null;
}

export function toBnDistrict(en: string | null | undefined): string | null {
  if (!en) return null;
  const key = en.toLowerCase().replace(/\s*district\s*/i, "").trim();
  return DISTRICT_EN_TO_BN[key] ?? null;
}

// Fuzzy match: try exact, then contains (both directions), then English->Bengali map
export function matchDivision(name: string | null | undefined): string | null {
  if (!name) return null;
  const cleaned = name.replace(/বিভাগ|division/gi, "").trim();
  const lower = cleaned.toLowerCase();
  // exact
  for (const d of BD_DIVISIONS) {
    if (d === cleaned) return d;
    if (d.toLowerCase() === lower) return d;
  }
  // contains
  for (const d of BD_DIVISIONS) {
    const dl = d.toLowerCase();
    if (lower.includes(dl) || dl.includes(lower)) return d;
  }
  // english map
  return toBnDivision(cleaned);
}

export function matchDistrict(division: string | null | undefined, name: string | null | undefined): string | null {
  if (!division || !name) return null;
  const districts = BD_DISTRICTS[division] ?? [];
  const cleaned = name.replace(/জেলা|district/gi, "").trim();
  const lower = cleaned.toLowerCase();
  for (const d of districts) {
    if (d === cleaned) return d;
    if (d.toLowerCase() === lower) return d;
  }
  for (const d of districts) {
    const dl = d.toLowerCase();
    if (lower.includes(dl) || dl.includes(lower)) return d;
  }
  return toBnDistrict(cleaned);
}