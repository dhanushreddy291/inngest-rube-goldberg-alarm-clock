import { snoozeIntake } from "./snooze-intake";
import { morningButlerOrchestrator } from "./orchestrator";
import { espressoMaker } from "./espresso-maker";
import { departmentWorker } from "./department-worker";
import { morningBriefingBatcher } from "./briefing-batcher";

export const functions = [
  snoozeIntake,
  morningButlerOrchestrator,
  espressoMaker,
  departmentWorker,
  morningBriefingBatcher,
];

export {
  snoozeIntake,
  morningButlerOrchestrator,
  espressoMaker,
  departmentWorker,
  morningBriefingBatcher,
};
