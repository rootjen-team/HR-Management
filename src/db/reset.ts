import "dotenv/config";
import * as readline from "readline";
import { resetDatabase } from "./maintenance";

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
    console.warn("WARNING: This will DROP ALL TABLES including schema and migrations.");
    console.warn("You must run `npm run db:migrate` and `npm run db:seed` afterwards.\n");
    const answer = await ask('Type "RESET DATABASE" to confirm: ');
    if (answer !== "RESET DATABASE") {
      console.log("Aborted.");
      process.exit(0);
    }
  }

  console.log("Resetting database...");
  const result = await resetDatabase();
  console.log(`Dropped ${result.dropped.length} tables:`, result.dropped.join(", "));
  console.log("\nNext steps:");
  console.log("  npm run db:migrate");
  console.log("  npm run db:seed");
  process.exit(0);
}

main().catch((err) => {
  console.error("Reset database failed:", err);
  process.exit(1);
});
