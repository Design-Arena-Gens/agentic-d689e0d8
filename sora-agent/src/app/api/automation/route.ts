import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { readAutomationState, writeAutomationState } from "@/lib/storage";
import { AutomationTask } from "@/lib/types";

export async function GET() {
  const state = readAutomationState();
  return NextResponse.json(state);
}

export async function POST(request: NextRequest) {
  const payload = (await request.json()) as Partial<AutomationTask>;

  if (!payload.title || !payload.scheduledFor || !payload.blueprintId) {
    return NextResponse.json(
      { error: "Missing title, scheduledFor, or blueprintId" },
      { status: 400 }
    );
  }

  const state = readAutomationState();

  const newTask: AutomationTask = {
    id: uuid(),
    title: payload.title,
    status: "pending",
    scheduledFor: payload.scheduledFor,
    priority: payload.priority ?? "medium",
    blueprintId: payload.blueprintId,
    notes: payload.notes ?? "",
    lastRun: null,
    metrics: {
      engagementRate: 0,
      views: 0,
      watchTime: 0,
    },
  };

  const newState = writeAutomationState({
    ...state,
    automationTasks: [...state.automationTasks, newTask],
  });

  return NextResponse.json(newState, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const payload = (await request.json()) as Partial<AutomationTask> & { id?: string };

  if (!payload.id) {
    return NextResponse.json({ error: "Missing task id" }, { status: 400 });
  }

  const state = readAutomationState();
  const tasks = state.automationTasks.map((task) =>
    task.id === payload.id
      ? {
          ...task,
          ...payload,
          metrics: {
            engagementRate: payload.metrics?.engagementRate ?? task.metrics.engagementRate,
            views: payload.metrics?.views ?? task.metrics.views,
            watchTime: payload.metrics?.watchTime ?? task.metrics.watchTime,
          },
        }
      : task
  );

  const newState = writeAutomationState({
    ...state,
    automationTasks: tasks,
  });

  return NextResponse.json(newState);
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get("id");

  if (!taskId) {
    return NextResponse.json({ error: "Missing task id" }, { status: 400 });
  }

  const state = readAutomationState();
  const tasks = state.automationTasks.filter((task) => task.id !== taskId);

  const newState = writeAutomationState({
    ...state,
    automationTasks: tasks,
  });

  return NextResponse.json(newState);
}
