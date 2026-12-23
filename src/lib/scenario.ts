import type { DeviceValue, Scenario, ScenarioContext } from "./types";

export interface ScenarioDef {
  id: Scenario;
  label: string;
  shortLabel: string;
  dateLine: string;
  clock: string;
  description: string;
}

export const SCENARIOS: Record<Scenario, ScenarioDef> = {
  sunday: {
    id: "sunday",
    label: "Lazy Sunday",
    shortLabel: "Sunday",
    dateLine: "Sunday · nothing on the calendar",
    clock: "07:00",
    description: "No meetings, no rush. The butler still refuses to let you sleep until noon.",
  },
  boss_meeting: {
    id: "boss_meeting",
    label: "8:30 AM Boss Presentation",
    shortLabel: "Boss 08:30",
    dateLine: "Monday · 08:30 Boss Presentation",
    clock: "07:00",
    description: "90 minutes until you present to your boss. Priority 120 for anything meeting-related.",
  },
};

export const SCENARIO_ORDER: Scenario[] = ["sunday", "boss_meeting"];

export function buildScenarioContext(scenario: Scenario): ScenarioContext {
  if (scenario === "boss_meeting") {
    return {
      headline: "08:30 Boss Presentation in 90 min · overcast 9°C",
      weather: "Overcast · 9°C · no rain before noon",
      firstEvent: "08:30 Boss Presentation — slides not opened yet",
      commute: "Route 9 traffic · leave by 07:45 (18 min)",
    };
  }
  return {
    headline: "No meetings today · crisp & sunny 14°C",
    weather: "Crisp & sunny · 14°C",
    firstEvent: "No meetings — the calendar is yours",
    commute: "Sunday roads are clear · 12 min to brunch",
  };
}

export interface TaskDef {
  task: "blinds" | "lights" | "thermostat" | "commute" | "calendar";
  deviceKey: "blinds" | "lights" | "thermostat" | "commute" | "calendarAlert";
  label: string;
  urgency: "normal" | "critical";
}

/**
 * Fan-out plan. The critical calendar alert is intentionally dispatched LAST so
 * that it lands in the throttle queue behind routine tasks and visibly jumps
 * ahead of them via priority 120.
 */
export function buildDepartmentTasks(scenario: Scenario): TaskDef[] {
  return [
    { task: "blinds", deviceKey: "blinds", label: "Opening Curtains", urgency: "normal" },
    { task: "lights", deviceKey: "lights", label: "Warm Wake-Up Lights", urgency: "normal" },
    { task: "thermostat", deviceKey: "thermostat", label: "Thermostat Nudge", urgency: "normal" },
    { task: "commute", deviceKey: "commute", label: "Commute Check", urgency: "normal" },
    {
      task: "calendar",
      deviceKey: "calendarAlert",
      label: scenario === "boss_meeting" ? "Boss Meeting Alert" : "Calendar Check",
      urgency: scenario === "boss_meeting" ? "critical" : "normal",
    },
  ];
}

export function runDepartmentTask(
  task: TaskDef["task"],
  scenario: Scenario,
): { state: DeviceValue; summary: string } {
  const boss = scenario === "boss_meeting";
  switch (task) {
    case "blinds":
      return {
        state: {
          value: boss ? "100% open" : "70% open",
          detail: boss ? "Full daylight — no hiding under the duvet" : "Soft Sunday light, motorized",
          tone: "good",
        },
        summary: boss
          ? "Opening Curtains — 100% open, full daylight on"
          : "Opening Curtains — 70% open, soft Sunday light",
      };
    case "lights":
      return {
        state: { value: "Warm 2700K", detail: "Wake-up lights on, 60% brightness", tone: "good" },
        summary: "Warm Wake-Up Lights — 2700K at 60%",
      };
    case "thermostat":
      return {
        state: { value: "21.5°C", detail: "Heating from 18°C — cozy in 4 min", tone: "good" },
        summary: "Thermostat Nudge — 21.5°C, up from 18°C",
      };
    case "commute":
      return boss
        ? {
            state: {
              value: "18 min · Route 9",
              detail: "Leave by 07:45 for the 08:30 presentation",
              tone: "warn",
            },
            summary: "Commute Check — Route 9 busy, leave by 07:45 (18 min)",
          }
        : {
            state: { value: "12 min · clear", detail: "Empty Sunday roads — brunch is safe", tone: "good" },
            summary: "Commute Check — roads clear, 12 min to brunch",
          };
    case "calendar":
      return boss
        ? {
            state: {
              value: "⚠ 08:30 Boss Presentation",
              detail: "First meeting · slides not opened yet",
              tone: "warn",
            },
            summary: "Boss Meeting Alert — 08:30 presentation, slides not opened",
          }
        : {
            state: { value: "Free all day", detail: "No meetings — the calendar is yours", tone: "good" },
            summary: "Calendar Check — no meetings today",
          };
  }
}

export function buildNuclearSlack(scenario: Scenario, persona: string): {
  to: string;
  channel: string;
  message: string;
} {
  const butlerNote = `Drafted by Morning Butler (${persona.replace(/_/g, " ")}) after 20s of no proof of life.`;
  if (scenario === "boss_meeting") {
    return {
      to: "Your Boss",
      channel: "#general",
      message: `Hi! Quick heads-up — I overslept and may be a few minutes late to the 8:30 presentation. Starting my slides now... in the shower. 🙈 (${butlerNote})`,
    };
  }
  return {
    to: "Brunch Group",
    channel: "#weekend-plans",
    message: `Hey! Running late for brunch — the butler tried, I didn't. Save me a seat and a pancake. 🥞 (${butlerNote})`,
  };
}
