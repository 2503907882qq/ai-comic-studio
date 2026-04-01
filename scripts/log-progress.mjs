import fs from "node:fs";

const message = process.argv.slice(2).join(" ").trim();

if (!message) {
  console.error("Usage: npm run progress:log -- \"message\"");
  process.exit(1);
}

const progressPath = new URL("../progress.txt", import.meta.url);
const timestamp = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Shanghai",
}).format(new Date());

fs.appendFileSync(progressPath, `[${timestamp}] ${message}\n`);
console.log("Progress appended to progress.txt");
