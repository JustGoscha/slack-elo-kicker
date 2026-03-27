import { App } from "@slack/bolt";
import { handleKickerCommand } from "./src/commands";

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
});

app.command("/kicker", async ({ command, ack, respond }) => {
  await ack();
  await handleKickerCommand(command, respond);
});

(async () => {
  const port = Number(process.env.PORT) || 3000;
  await app.start(port);
  console.log(`⚡ Kicker Elo bot is running on port ${port}`);
})();
