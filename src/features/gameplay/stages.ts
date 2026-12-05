import type { Edition, Stage, StageType } from "@/types/gameplay";

type EditionNode = Edition["nodes"][number];

/** Turns one edition node into the stage list the engine plays. */
export function buildStages(node: EditionNode): Stage[] {
  const nodeType = node.type as StageType;
  return node.subStages.map((stage, index) => ({
    ...stage,
    type: nodeType,
    mapTitle: node.mapTitle,
    mapSubtitle: node.mapSubtitle,
    question: "question" in stage ? stage.question : node.mapTitle,
    attemptsAllowed: "attemptsAllowed" in stage ? stage.attemptsAllowed : 3,
    points: "points" in stage ? stage.points : 100,
    id: stage.id ?? `${node.id}-stage-${index + 1}`,
  })) as Stage[];
}