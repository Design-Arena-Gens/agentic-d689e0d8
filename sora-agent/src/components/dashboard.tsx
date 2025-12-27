"use client";

import { useEffect, useMemo, useState } from "react";
import { AutomationBlueprint, AutomationState, AutomationTask, ChannelProfile } from "@/lib/types";

const defaultState: AutomationState = {
  channelProfile: {
    id: "",
    channelName: "",
    platform: "",
    targetAudience: "",
    tone: "",
    postingCadence: "",
    preferredFormats: [],
    distributionHooks: [],
  },
  automationBlueprints: [],
  automationTasks: [],
};

type AgentEvent = {
  id: string;
  timestamp: string;
  summary: string;
};

type BlueprintDraft = {
  title: string;
  description: string;
  steps: {
    title: string;
    tool: string;
    prompt: string;
  }[];
};

const emptyDraft: BlueprintDraft = {
  title: "",
  description: "",
  steps: [
    {
      title: "Discover Trends",
      tool: "Aggregator",
      prompt: "Identify emerging Sora prompt themes across AI communities.",
    },
  ],
};

function formatDate(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

export default function Dashboard() {
  const [state, setState] = useState<AutomationState>(defaultState);
  const [isLoading, setIsLoading] = useState(true);
  const [agentEvent, setAgentEvent] = useState<AgentEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blueprintDraft, setBlueprintDraft] = useState<BlueprintDraft>(emptyDraft);
  const [taskDraft, setTaskDraft] = useState({
    title: "",
    scheduledFor: new Date().toISOString().slice(0, 16),
    blueprintId: "",
    priority: "medium" as AutomationTask["priority"],
    notes: "",
  });
  const [profileDraft, setProfileDraft] = useState<ChannelProfile | null>(null);

  const loadState = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/automation", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load state");
      const data = (await res.json()) as AutomationState;
      setState(data);
      setProfileDraft(data.channelProfile);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  const handleChannelUpdate = async (payload: Partial<ChannelProfile>) => {
    try {
      const res = await fetch("/api/channel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update channel profile");
      const profile = (await res.json()) as ChannelProfile;
      setState((current) => ({ ...current, channelProfile: profile }));
      setProfileDraft(profile);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update channel");
    }
  };

  const handleBlueprintCreate = async () => {
    if (!blueprintDraft.title || !blueprintDraft.description) {
      setError("Blueprint title and description are required");
      return;
    }

    try {
      const res = await fetch("/api/blueprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blueprintDraft),
      });
      if (!res.ok) throw new Error("Failed to create blueprint");
      const blueprints = (await res.json()) as AutomationBlueprint[];
      setState((current) => ({ ...current, automationBlueprints: blueprints }));
      setBlueprintDraft(emptyDraft);
      setTaskDraft((draft) => ({ ...draft, blueprintId: blueprints[blueprints.length - 1]?.id ?? "" }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create blueprint");
    }
  };

  const handleTaskCreate = async () => {
    if (!taskDraft.title || !taskDraft.blueprintId) {
      setError("Task title and blueprint are required");
      return;
    }

    try {
      const res = await fetch("/api/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...taskDraft,
          scheduledFor: new Date(taskDraft.scheduledFor).toISOString(),
        }),
      });
      if (!res.ok) throw new Error("Failed to create task");
      const nextState = (await res.json()) as AutomationState;
      setState(nextState);
      setTaskDraft({
        title: "",
        scheduledFor: new Date().toISOString().slice(0, 16),
        blueprintId: nextState.automationBlueprints[0]?.id ?? "",
        priority: "medium",
        notes: "",
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create task");
    }
  };

  const handleTaskDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/automation?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete task");
      const nextState = (await res.json()) as AutomationState;
      setState(nextState);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete task");
    }
  };

  const runAgent = async () => {
    try {
      const res = await fetch("/api/agent/run", { method: "POST" });
      if (!res.ok) throw new Error("Agent sweep failed");
      const data = (await res.json()) as { state: AutomationState; analyticsEvent: AgentEvent };
      setState(data.state);
      setAgentEvent(data.analyticsEvent);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to run agent");
    }
  };

  const automationScore = useMemo(() => {
    if (!state.automationTasks.length) return 0;
    const completed = state.automationTasks.filter((task) => task.status === "completed").length;
    return Math.round((completed / state.automationTasks.length) * 100);
  }, [state.automationTasks]);

  if (isLoading) {
    return <div className="panel">Loading automation workspace…</div>;
  }

  return (
    <div className="grid">
      <section className="panel span-2">
        <header className="panel-header">
          <div>
            <h1>Sora Channel Automation</h1>
            <p>Command center for orchestrating Sora drops and distribution.</p>
          </div>
          <div className="score">{automationScore}% orchestrated</div>
        </header>
        {error && <div className="error-message">{error}</div>}
        <div className="channel-profile">
          <div>
            <h2>{state.channelProfile.channelName}</h2>
            <p className="subtle">
              {state.channelProfile.platform} • Targeting {state.channelProfile.targetAudience}
            </p>
            <p>{state.channelProfile.tone}</p>
            <div className="tags">
              {state.channelProfile.preferredFormats.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
          <div>
            <label>
              Posting cadence
              <input
                value={profileDraft?.postingCadence ?? ""}
                onChange={(event) =>
                  setProfileDraft((draft) =>
                    draft ? { ...draft, postingCadence: event.target.value } : draft
                  )
                }
              />
            </label>
            <label>
              Tone of voice
              <input
                value={profileDraft?.tone ?? ""}
                onChange={(event) =>
                  setProfileDraft((draft) => (draft ? { ...draft, tone: event.target.value } : draft))
                }
              />
            </label>
            <button onClick={() => profileDraft && handleChannelUpdate(profileDraft)}>Update Channel</button>
          </div>
        </div>
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>Agent Run</h2>
          <button onClick={runAgent}>Run Sora Agent</button>
        </header>
        {agentEvent ? (
          <div className="agent-event">
            <h3>Last sweep</h3>
            <p>{agentEvent.summary}</p>
            <small>{formatDate(agentEvent.timestamp)}</small>
          </div>
        ) : (
          <p>No sweeps executed yet.</p>
        )}
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>Create Automation Blueprint</h2>
          <button onClick={handleBlueprintCreate}>Save Blueprint</button>
        </header>
        <label>
          Title
          <input
            value={blueprintDraft.title}
            onChange={(event) => setBlueprintDraft({ ...blueprintDraft, title: event.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            value={blueprintDraft.description}
            onChange={(event) =>
              setBlueprintDraft({ ...blueprintDraft, description: event.target.value })
            }
          />
        </label>
        <div className="steps">
          {blueprintDraft.steps.map((step, index) => (
            <div key={index} className="step">
              <input
                value={step.title}
                onChange={(event) => {
                  const steps = [...blueprintDraft.steps];
                  steps[index] = { ...steps[index], title: event.target.value };
                  setBlueprintDraft({ ...blueprintDraft, steps });
                }}
                placeholder="Step title"
              />
              <input
                value={step.tool}
                onChange={(event) => {
                  const steps = [...blueprintDraft.steps];
                  steps[index] = { ...steps[index], tool: event.target.value };
                  setBlueprintDraft({ ...blueprintDraft, steps });
                }}
                placeholder="Tool or integration"
              />
              <textarea
                value={step.prompt}
                onChange={(event) => {
                  const steps = [...blueprintDraft.steps];
                  steps[index] = { ...steps[index], prompt: event.target.value };
                  setBlueprintDraft({ ...blueprintDraft, steps });
                }}
                placeholder="Prompt or instruction"
              />
            </div>
          ))}
        </div>
        <button
          className="ghost"
          onClick={() =>
            setBlueprintDraft({
              ...blueprintDraft,
              steps: [
                ...blueprintDraft.steps,
                {
                  title: "",
                  tool: "",
                  prompt: "",
                },
              ],
            })
          }
        >
          Add Step
        </button>
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>Schedule Automation Task</h2>
          <button onClick={handleTaskCreate}>Create Task</button>
        </header>
        <label>
          Task title
          <input
            value={taskDraft.title}
            onChange={(event) => setTaskDraft({ ...taskDraft, title: event.target.value })}
            placeholder="e.g. Neon City Showcase drop"
          />
        </label>
        <label>
          Launch window
          <input
            type="datetime-local"
            value={taskDraft.scheduledFor}
            onChange={(event) => setTaskDraft({ ...taskDraft, scheduledFor: event.target.value })}
          />
        </label>
        <label>
          Automation blueprint
          <select
            value={taskDraft.blueprintId}
            onChange={(event) => setTaskDraft({ ...taskDraft, blueprintId: event.target.value })}
          >
            <option value="">Select blueprint</option>
            {state.automationBlueprints.map((blueprint) => (
              <option key={blueprint.id} value={blueprint.id}>
                {blueprint.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select
            value={taskDraft.priority}
            onChange={(event) =>
              setTaskDraft({ ...taskDraft, priority: event.target.value as AutomationTask["priority"] })
            }
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <label>
          Notes
          <textarea
            value={taskDraft.notes}
            onChange={(event) => setTaskDraft({ ...taskDraft, notes: event.target.value })}
          />
        </label>
      </section>

      <section className="panel span-2">
        <header className="panel-header">
          <h2>Automation Queue</h2>
          <span>{state.automationTasks.length} items</span>
        </header>
        {state.automationTasks.length === 0 ? (
          <p>No automation tasks yet. Create your first drop schedule.</p>
        ) : (
          <table className="task-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Blueprint</th>
                <th>Window</th>
                <th>Metrics</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {state.automationTasks.map((task) => {
                const blueprint = state.automationBlueprints.find((bp) => bp.id === task.blueprintId);
                return (
                  <tr key={task.id}>
                    <td>
                      <strong>{task.title}</strong>
                      <p className="subtle">{task.notes}</p>
                    </td>
                    <td>
                      <span className={`status status-${task.status}`}>{task.status}</span>
                      <small>{task.priority} priority</small>
                    </td>
                    <td>{blueprint?.title ?? "-"}</td>
                    <td>
                      <small>Launch:</small>
                      <div>{formatDate(task.scheduledFor)}</div>
                      <small>Completed:</small>
                      <div>{formatDate(task.lastRun)}</div>
                    </td>
                    <td>
                      <div>{task.metrics.views.toLocaleString()} views</div>
                      <div>{(task.metrics.engagementRate * 100).toFixed(1)}% engagement</div>
                      <div>{task.metrics.watchTime} sec watch time</div>
                    </td>
                    <td>
                      <button className="ghost" onClick={() => handleTaskDelete(task.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel span-2">
        <header className="panel-header">
          <h2>Blueprint Library</h2>
          <span>{state.automationBlueprints.length} blueprints</span>
        </header>
        {state.automationBlueprints.length === 0 ? (
          <p>Define a blueprint to templatize production flows for your Sora drops.</p>
        ) : (
          <div className="blueprint-grid">
            {state.automationBlueprints.map((blueprint) => (
              <article key={blueprint.id} className="blueprint-card">
                <header>
                  <h3>{blueprint.title}</h3>
                  <p>{blueprint.description}</p>
                </header>
                <ol>
                  {blueprint.steps.map((step) => (
                    <li key={step.id}>
                      <strong>{step.title}</strong>
                      <span>{step.tool}</span>
                      <p>{step.prompt}</p>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
