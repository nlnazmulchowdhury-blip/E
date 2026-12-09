"use server";

import { getForYouPage } from "@/lib/for-you";

export async function fetchForYouPage(offset: number) {
  return getForYouPage(offset);
}