import { App, ExpressReceiver } from "@slack/bolt";
import { handleKickerCommand } from "../../src/commands";

const receiver = new ExpressReceiver({
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
  processBeforeResponse: true,
});

const app = new App({
  token: process.env.SLACK_BOT_TOKEN!,
  receiver,
  processBeforeResponse: true,
});

app.command("/kicker", async ({ command, ack, respond }) => {
  await ack();
  await handleKickerCommand(command, respond);
});

export default receiver.app;
