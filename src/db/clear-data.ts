import "dotenv/config";
import * as readline from "readline";
import { clearAllData } from "./maintenance";

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const force = process.argv.includes("--force");

  if (!force) {
    console.warn("WARNING: This will delete ALL data from every table.");
    console.warn("Table structure will be kept.\n");
    const answer = await ask('Type "CLEAR DATA" to confirm: ');
    if (answer !== "CLEAR DATA") {
      console.log("Aborted.");
      process.exit(0);
    }
  }

  console.log("Clearing all data...");
  const result = await clearAllData();
  console.log(`Cleared ${result.cleared.length} tables:`, result.cleared.join(", "));
  console.log("\nRun `npm run db:seed` to restore default data.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Clear data failed:", err);
  process.exit(1);
});
