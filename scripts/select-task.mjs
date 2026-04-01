import fs from "node:fs";

const path = new URL("../task.json", import.meta.url);
const content = fs.readFileSync(path, "utf8");
const taskState = JSON.parse(content);

const priorityOrder = { high: 0, medium: 1, low: 2 };
const nextTask = taskState.tasks
  .filter((task) => task.status !== "passed")
  .sort((left, right) => {
    const leftPriority = priorityOrder[left.priority] ?? 9;
    const rightPriority = priorityOrder[right.priority] ?? 9;
    return leftPriority - rightPriority;
  })[0];

if (!nextTask) {
  console.log("All tasks are completed.");
  process.exit(0);
}

console.log(JSON.stringify(nextTask, null, 2));
