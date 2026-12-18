import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ error: "Nagad integration not implemented" }, { status: 501 });
}

export async function POST() {
  return NextResponse.json({ error: "Nagad integration not implemented" }, { status: 501 });
}