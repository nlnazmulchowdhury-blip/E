// ডেলিভারি চার্জ ঢাকার ভেতরে/বাইরে নির্ভর করে। ইউজার বিভাগ বাংলায় ("ঢাকা")
// বা ইংরেজিতে ("Dhaka") — দুভাবেই লিখতে পারে, তাই দুটোই চেনা হয়।
// ঠিকানা না থাকলে ঢাকার ভেতরে ধরা হয় (আগের আচরণ অপরিবর্তিত)।
export function isInsideDhaka(division: string | null | undefined): boolean {
  if (!division) return true;
  return division.toLowerCase().includes("dhaka") || division.includes("ঢাকা");
}
