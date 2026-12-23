// The first-run question: what a person wants to use the app for, and the features that goes with.
// No page code here. Each goal lists the features it brings, including ones that only work better with it.
import { withRequirements } from "./registry.js";
import { STARTING_SET } from "./enabled.js";

export const GOALS = [
  { id: "shopping", label: "Plan shopping and keep track of what is at home", features: ["list", "pantry"] },
  { id: "cooking", label: "Cook from recipes and plan meals", features: ["recipes", "mealplan", "list", "pantry"] },
  { id: "nutrition", label: "Track what I eat", features: ["nutrition"] },
  { id: "money", label: "Track spending and income", features: ["budget", "list"] }
];

// The features for the goals picked. Picking none is the same as skipping.
export function featuresForGoals(ids) {
  const picked = GOALS.filter((goal) => ids.includes(goal.id)).flatMap((goal) => goal.features);
  return withRequirements(picked.length > 0 ? picked : STARTING_SET);
}
