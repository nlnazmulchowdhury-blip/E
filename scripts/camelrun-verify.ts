// camelRun ইন্টিগ্রেশন যাচাই স্ক্রিপ্ট।
// চালান: npm run ai:camelrun:verify   (CAMELRUN_API_KEY env লাগবে)
// একটি নতুন সেশন খোলে, একটি টেস্ট মেসেজ পাঠায়, তারপর একই সেশনে ফলো-আপ পাঠায়।
import { isCamelrunConfigured, verifyCamelrun } from "../src/lib/camelrun.ts";

async function main() {
  if (!isCamelrunConfigured()) {
    console.error("CAMELRUN_API_KEY সেট নেই — env-এ দিয়ে আবার চালান।");
    process.exit(1);
  }

  const result = await verifyCamelrun();
  if (!result.ok) {
    const status = result.status ? ` (HTTP ${result.status})` : "";
    const detail = result.detail ? ` — ${result.detail}` : "";
    console.error(`camelRun যাচাই ব্যর্থ: ${result.reason}${status}${detail}`);
    if (result.sessionId) console.error(`session: ${result.sessionId}`);
    process.exit(1);
  }

  console.log(`session: ${result.sessionId}`);
  console.log(`প্রথম উত্তর: ${result.testReply}`);
  console.log(`ফলো-আপ উত্তর: ${result.followUpReply}`);
  if (!result.remembered) {
    console.error("ফলো-আপে আগের কোড ওয়ার্ড মেলেনি।");
    process.exit(1);
  }
  console.log("camelRun ঠিক আছে: একই সেশনে টেস্ট রিপ্লাই ও ফলো-আপ দুটোই এসেছে।");
}

main().catch((error) => {
  console.error("camelRun যাচাইয়ের সময় ত্রুটি:", error instanceof Error ? error.message : error);
  process.exit(1);
});