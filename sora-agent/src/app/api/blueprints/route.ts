import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { readAutomationState, writeAutomationState } from "@/lib/storage";
import { AutomationBlueprint } from "@/lib/types";

export async function GET() {
  const state = readAutomationState();
  return NextResponse.json(state.automationBlueprints);
}

export async function POST(request: NextRequest) {
  const payload = (await request.json()) as Partial<AutomationBlueprint>;

  if (!payload.title || !payload.description || !payload.steps?.length) {
    return NextResponse.json({ error: "Missing blueprint fields" }, { status: 400 });
  }

  const blueprint: AutomationBlueprint = {
    id: uuid(),
    title: payload.title,
    description: payload.description,
    steps: payload.steps.map((step) => ({
      id: uuid(),
      title: step.title ?? "Untitled step",
      tool: step.tool ?? "Custom",
      prompt: step.prompt ?? "",
    })),
  };

  const state = readAutomationState();
  const newState = writeAutomationState({
    ...state,
    automationBlueprints: [...state.automationBlueprints, blueprint],
  });

  return NextResponse.json(newState.automationBlueprints, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Missing blueprint id" }, { status: 400 });
  }

  const state = readAutomationState();
  const newState = writeAutomationState({
    ...state,
    automationBlueprints: state.automationBlueprints.filter((bp) => bp.id !== id),
  });

  return NextResponse.json(newState.automationBlueprints);
}
