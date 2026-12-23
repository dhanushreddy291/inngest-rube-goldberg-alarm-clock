import { eventType, invoke } from "inngest";
import { z } from "zod";

export const snoozePressed = eventType("butler/snooze.pressed", {
  schema: z.object({
    sessionId: z.string(),
    waveId: z.string(),
    tapCount: z.number().int().min(1),
  }),
});

export const protocolStart = eventType("butler/protocol.start", {
  schema: z.object({
    sessionId: z.string(),
    waveId: z.string(),
    tapCount: z.number().int().min(1),
  }),
});

export const protocolCancelled = eventType("butler/protocol.cancelled", {
  schema: z.object({
    sessionId: z.string(),
    reason: z.string(),
  }),
});

export const proofSubmitted = eventType("butler/proof.submitted", {
  schema: z.object({
    sessionId: z.string(),
    waveId: z.string(),
    answer: z.number().int(),
    correct: z.boolean(),
  }),
});

export const TASK_IDS = ["blinds", "lights", "thermostat", "commute", "calendar"] as const;
export type TaskId = (typeof TASK_IDS)[number];

export const taskRequested = eventType("department/task.requested", {
  schema: z.object({
    sessionId: z.string(),
    waveId: z.string(),
    task: z.enum(TASK_IDS),
    deviceKey: z.enum(["blinds", "lights", "thermostat", "commute", "calendarAlert"]),
    label: z.string(),
    urgency: z.enum(["normal", "critical"]),
  }),
});

export const taskCompleted = eventType("department/task.completed", {
  schema: z.object({
    sessionId: z.string(),
    waveId: z.string(),
    task: z.enum(TASK_IDS),
    label: z.string(),
    summary: z.string(),
  }),
});

/** Invoke trigger schema for smart-espresso-maker. */
export const brewRequested = invoke(
  z.object({
    sessionId: z.string(),
    waveId: z.string(),
    flakyWifi: z.boolean(),
    emptyTank: z.boolean(),
    coldBoiler: z.boolean(),
  }),
);
