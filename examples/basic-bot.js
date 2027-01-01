"use strict";

/**
 * Basic Instagram Bot Example using ica-unofficial v1.0.0
 *
 * Usage:
 *   INSTAGRAM_APP_STATE_PATH=./appstate.json node examples/basic-bot.js
 */

const path = require("path");
const login = require("../index");

async function main() {
  const appStatePath = process.env.INSTAGRAM_APP_STATE_PATH || path.join(__dirname, "../../appstate.json");

  const api = await login({ appStatePath }, {
    mode: "auto",
    listenEvents: true,
    selfListen: false
  });

  const me = await api.getCurrentUser();
  console.log(`Logged in as @${me.username} (${me.full_name}) [ID: ${api.getCurrentUserID()}]`);

  const stop = api.listenMqtt(async (err, event) => {
    if (err) {
      console.error("MQTT error:", err.message);
      return;
    }

    if (event.type !== "message" || !event.body) return;
    console.log(`[${event.threadID}] ${event.senderID}: ${event.body}`);

    if (event.body === "!ping") {
      await api.sendMessage("🏓 Pong!", event.threadID);
    } else if (event.body.startsWith("!profile ")) {
      const target = event.body.slice(9).trim();
      const p = await api.getProfileInfo(target);
      await api.sendMessage(
        `📸 @${p.username} (${p.full_name})\n👥 Followers: ${p.followers.toLocaleString()}\n🖼️ Posts: ${p.posts.toLocaleString()}`,
        event.threadID
      );
    } else if (event.body.startsWith("!dl ")) {
      const url = event.body.slice(4).trim();
      const res = await api.downloadMedia(url, "./downloads");
      const file = res.path || res.files?.[0]?.path;
      if (file) {
        await api.sendMessage({ body: "✅ Downloaded!", attachment: file }, event.threadID);
      }
    }
  });

  process.on("SIGINT", () => {
    console.log("\nShutting down...");
    stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
