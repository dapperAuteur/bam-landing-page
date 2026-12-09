import { NextRequest, NextResponse } from "next/server";
import { handleSpeakingRequest } from "@/lib/inbox/handleSpeakingRequest";

export async function POST(request: NextRequest) {
  return handleSpeakingRequest(request);
}

export async function GET() {
  return NextResponse.json({ message: "Method not allowed" }, { status: 405 });
}
