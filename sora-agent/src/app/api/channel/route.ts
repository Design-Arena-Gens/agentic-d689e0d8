import { NextRequest, NextResponse } from "next/server";
import { readAutomationState, writeAutomationState } from "@/lib/storage";
import { ChannelProfile } from "@/lib/types";

export async function GET() {
  const state = readAutomationState();
  return NextResponse.json(state.channelProfile);
}

export async function PUT(request: NextRequest) {
  const payload = (await request.json()) as Partial<ChannelProfile>;

  const state = readAutomationState();
  const newState = writeAutomationState({
    ...state,
    channelProfile: {
      ...state.channelProfile,
      ...payload,
      preferredFormats: payload.preferredFormats ?? state.channelProfile.preferredFormats,
      distributionHooks: payload.distributionHooks ?? state.channelProfile.distributionHooks,
    },
  });

  return NextResponse.json(newState.channelProfile);
}
