import fs from "node:fs";

const featureListPath = new URL("../feature-list.json", import.meta.url);
const taskPath = new URL("../task.json", import.meta.url);

const featureList = JSON.parse(fs.readFileSync(featureListPath, "utf8"));
const taskState = JSON.parse(fs.readFileSync(taskPath, "utf8"));

const syncedTasks = taskState.tasks.map((task) => {
  const feature = featureList.find((item) => item.id === task.id);
  if (!feature) {
    return task;
  }

  return {
    ...task,
    passes: feature.passes,
    status: feature.passes ? "passed" : task.status === "passed" ? "pending" : task.status,
  };
});

taskState.tasks = syncedTasks;
taskState.meta.updatedAt = new Date().toISOString();

fs.writeFileSync(taskPath, `${JSON.stringify(taskState, null, 2)}\n`);
console.log("task.json synced from feature-list.json");
