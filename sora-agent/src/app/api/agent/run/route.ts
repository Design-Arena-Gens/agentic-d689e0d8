import { NextResponse } from "next/server";
import { runAutomationSweep } from "@/lib/agent";

export async function POST() {
  const result = runAutomationSweep();
  return NextResponse.json(result);
}
