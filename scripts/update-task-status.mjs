import fs from "node:fs";

const args = process.argv.slice(2);
const getArg = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const taskId = getArg("--id");
const status = getArg("--status");

if (!taskId || !status) {
  console.error("Usage: npm run task:update -- --id <task-id> --status <pending|in_progress|passed|blocked>");
  process.exit(1);
}

const taskPath = new URL("../task.json", import.meta.url);
const featurePath = new URL("../feature-list.json", import.meta.url);

const taskState = JSON.parse(fs.readFileSync(taskPath, "utf8"));
const featureState = JSON.parse(fs.readFileSync(featurePath, "utf8"));

taskState.tasks = taskState.tasks.map((task) =>
  task.id === taskId
    ? {
        ...task,
        status,
        passes: status === "passed",
      }
    : task,
);

const nextFeatureState = featureState.map((feature) =>
  feature.id === taskId
    ? {
        ...feature,
        passes: status === "passed",
      }
    : feature,
);

taskState.meta.updatedAt = new Date().toISOString();

fs.writeFileSync(taskPath, `${JSON.stringify(taskState, null, 2)}\n`);
fs.writeFileSync(featurePath, `${JSON.stringify(nextFeatureState, null, 2)}\n`);

console.log(`Updated ${taskId} => ${status}`);
