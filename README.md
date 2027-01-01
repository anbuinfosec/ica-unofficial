<div align="center">

<a href="https://github.com/anbuinfosec/ica-unofficial">
  <img src="https://raw.githubusercontent.com/anbuinfosec/ica-unofficial/main/assets/banner.svg" alt="ica-unofficial — Dual-Mode Instagram Chat, Media Downloader, MQTT & GraphQL API" width="100%" />
</a>

<br /><br />

[![npm version](https://img.shields.io/npm/v/ica-unofficial.svg?style=flat-square&logo=npm&color=cb3837)](https://www.npmjs.com/package/ica-unofficial)
[![npm downloads](https://img.shields.io/npm/dm/ica-unofficial.svg?style=flat-square&color=007ec6)](https://www.npmjs.com/package/ica-unofficial)
[![node](https://img.shields.io/node/v/ica-unofficial.svg?style=flat-square&logo=node.js&logoColor=white&color=339933)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178C6?style=flat-square&logo=typescript&logoColor=white)](./index.d.ts)
[![license](https://img.shields.io/npm/l/ica-unofficial.svg?style=flat-square&color=10b981)](./LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/anbuinfosec/ica-unofficial.svg?style=flat-square&logo=github)](https://github.com/anbuinfosec/ica-unofficial/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/anbuinfosec/ica-unofficial.svg?style=flat-square&logo=github)](https://github.com/anbuinfosec/ica-unofficial/issues)
[![Telegram](https://img.shields.io/badge/Telegram-AnbuSoft-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/AnbuSoft)
[![Portfolio](https://img.shields.io/badge/Website-anbuinfosec.com.bd-111827?style=flat-square&logo=google-chrome&logoColor=white)](https://anbuinfosec.com.bd)

<p>
  <strong>Unofficial Instagram Chat, Direct Messaging, Media Downloader &amp; GraphQL API for Node.js</strong><br />
  Modeled after <code>fb-chat-api</code> &amp; <code>fca-unofficial</code> — Dual-Mode App + Web on a single session cookie, real-time Iris MQTT, native DM photo/video uploads, HD media downloads, <strong>103 API methods</strong>, and <strong>352 Instagram GraphQL operations</strong>.
</p>

<p>
  <a href="./DOCS.md"><strong>📚 Full API Docs (113 Methods &amp; Examples)</strong></a> •
  <a href="#quick-start"><strong>🚀 Quick Start</strong></a> •
  <a href="./examples/basic-bot.js"><strong>🤖 Bot Example</strong></a> •
  <a href="https://t.me/AnbuSoft"><strong>📢 Telegram Channel</strong></a>
</p>

</div>

---

## ✨ Features

| Capability | Description |
| --- | --- |
| **Dual-Mode (App + Web)** | Share one session cookie (`appstate.json`, `cookies`, or `username/password`) across both Instagram Web GraphQL/MQTT and Mobile App REST APIs. |
| **Real-Time Iris MQTT** | Direct `wss://edge-chat.instagram.com/chat` listener (`listenMqtt`) with `MQIsdp` framing, `/ig_sub_iris` sync, keepalive pings, deduplication, and auto-reconnect — zero REST polling. |
| **Full DM & Media Uploads** | Send text, reactions, typing indicators, read receipts, unsend messages, and upload **photos & MP4 videos** directly into DMs via `rupload.instagram.com` + `IGDirectMediaSendMutation`. |
| **Universal HD Downloader** | Download **Reels (HD MP4)**, **Posts & Carousels**, **Active Stories & Highlights**, and **HD Profile Photos**, with automatic `/share/...` and `instagr.am` redirect resolution. |
| **352 GraphQL Operations** | Built-in catalog of 352 Instagram Web GraphQL queries & mutations callable by name via `api.graphqlByName(name, variables)` or searchable with `api.listGraphqlOperations(filter)`. |
| **Promise + Callback + TS** | Every method works with `async/await` or `(err, data)` callbacks and ships with full TypeScript types ([`index.d.ts`](./index.d.ts)). |

---

## 📦 Installation

```bash
npm install ica-unofficial
```

> Requires **Node.js 18+**

---

## 🚀 Quick Start

### 1. Login with Browser Session Cookies (`appstate.json`)

Export your Instagram cookies from your browser (JSON array containing `sessionid`, `ds_user_id`, `csrftoken`, `mid`, `ig_did`, etc.) and save them as `appstate.json`.

```javascript
const login = require("ica-unofficial");

async function main() {
  const api = await login(
    { appStatePath: "./appstate.json" },
    {
      mode: "auto",       // "auto" | "web" | "app"
      listenEvents: true,
      selfListen: false
    }
  );

  const me = await api.getCurrentUser();
  console.log(`Logged in as @${me.username} (${me.full_name})`);

  const stop = api.listenMqtt(async (err, event) => {
    if (err) return console.error("MQTT error:", err.message);
    if (event.type !== "message") return;

    console.log(`[${event.threadID}] ${event.senderID}: ${event.body}`);

    if (event.body === "!ping") {
      await api.sendMessage("🏓 Pong!", event.threadID);
    }

    if (event.body.startsWith("!dl ")) {
      const url = event.body.slice(4).trim();
      const res = await api.downloadMedia(url, "./downloads");
      const file = res.path || res.files?.[0]?.path;
      if (file) {
        await api.sendMessage({ body: "✅ Downloaded!", attachment: file }, event.threadID);
      }
    }
  });
}

main().catch(console.error);
```

### 2. Download Reels, Stories, Posts & HD Profile Photos

```javascript
// Live profile info
const profile = await api.getProfileInfo("@instagram");
console.log(profile.username, profile.followers, profile.hd_profile_pic_url);

// Download HD profile photo
const pfp = await api.downloadProfilePhoto("@instagram", "./downloads/pfp");

// Download Reel (supports /reel/..., /reels/..., and /share/... links)
const reel = await api.downloadReel("https://www.instagram.com/reel/DhqWAJaP_k0/", "./downloads/reels");

// Download active stories or highlights
const stories = await api.downloadStory("@instagram", "./downloads/stories");

// Universal auto-detecting downloader
const media = await api.downloadMedia("https://www.instagram.com/share/...", "./downloads");
```

### 3. Send Photos, Videos, Reactions & Typing Indicators in DM

```javascript
// Send text
const sent = await api.sendMessage("Hello from ica-unofficial!", threadID);

// Send photo or MP4 video directly in DM
await api.sendMessage({
  body: "Here is your video!",
  attachment: "./downloads/reel.mp4"
}, threadID);

// React, mark seen, typing, unsend
await api.sendReaction(threadID, sent.payload.item_id, "🔥");
await api.sendTypingIndicator(threadID, true);
await api.markAsRead(threadID, sent.payload.item_id);
await api.deleteThreadItem(threadID, sent.payload.item_id);
```

### 4. Social Actions & 352-Operation GraphQL Catalog

```javascript
// Follow / Unfollow / Like / Unlike / Save / Unsave
await api.followUser("@instagram");
await api.unfollowUser("@instagram");
await api.likeMedia("https://www.instagram.com/reel/DhqWAJaP_k0/");
await api.unlikeMedia("https://www.instagram.com/reel/DhqWAJaP_k0/");
await api.saveMedia("https://www.instagram.com/reel/DhqWAJaP_k0/");
await api.unsaveMedia("https://www.instagram.com/reel/DhqWAJaP_k0/");

// Browse & call any of the 352 built-in Instagram GraphQL operations
const directOps = api.listGraphqlOperations("IGDirect");
console.log(`Found ${directOps.length} Direct GraphQL operations`);

const viewer = await api.graphqlByName("PolarisViewerSettingsQuery", {
  __relay_internal__pv__IGDHideSeenWhenReadReceiptsOffGKrelayprovider: false
});
```

---

## 📚 Documentation

See **[DOCS.md](./DOCS.md)** for the complete API reference with runnable code examples for **all 113 methods & helpers**, options, MQTT event payloads, error handling, and TypeScript usage:

- [Authentication, Session Persistence & Options](./DOCS.md#authentication-session-persistence--options)
- [Real-Time MQTT Listener (`listenMqtt`)](./DOCS.md#real-time-mqtt-listener-listenmqtt)
- [Direct Messaging & Media Uploads](./DOCS.md#direct-messaging--media-uploads)
- [Inbox, Threads & Group Management](./DOCS.md#inbox-threads--group-management)
- [Profile, Users & Social Graph](./DOCS.md#profile-users--social-graph)
- [Search, Hashtags & Locations](./DOCS.md#search-hashtags--locations)
- [Reels, Stories, Posts & Profile Downloads](./DOCS.md#reels-stories-posts--profile-downloads)
- [Feeds, Media, Stories & Highlights](./DOCS.md#feeds--media-interactions)
- [352-Operation GraphQL Catalog & Low-Level HTTP](./DOCS.md#352-operation-graphql-catalog--low-level-http)

---

## 👨‍💻 Developer

<div align="center">

<a href="https://anbuinfosec.com.bd">
  <img src="https://raw.githubusercontent.com/anbuinfosec/ica-unofficial/main/assets/developer.svg" alt="Mohammad Alamin (@anbuinfosec) — Creator & Maintainer" width="100%" />
</a>

<br /><br />

[![GitHub](https://img.shields.io/badge/GitHub-anbuinfosec-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/anbuinfosec)
[![Portfolio](https://img.shields.io/badge/Portfolio-anbuinfosec.com.bd-0078D4?style=for-the-badge&logo=google-chrome&logoColor=white)](https://anbuinfosec.com.bd)
[![Telegram Channel](https://img.shields.io/badge/Telegram-AnbuSoft-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/AnbuSoft)
[![Email](https://img.shields.io/badge/Email-anbuinfosec%40gmail.com-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:anbuinfosec@gmail.com)
[![GitHub followers](https://img.shields.io/github/followers/anbuinfosec?style=for-the-badge&logo=github&label=Follow)](https://github.com/anbuinfosec)

</div>

| Field | Details |
| --- | --- |
| **Developer** | **Mohammad Alamin** |
| **GitHub** | [@anbuinfosec](https://github.com/anbuinfosec) |
| **Website / Portfolio** | [anbuinfosec.com.bd](https://anbuinfosec.com.bd) |
| **Telegram Channel** | [t.me/AnbuSoft](https://t.me/AnbuSoft) |
| **Repository** | [github.com/anbuinfosec/ica-unofficial](https://github.com/anbuinfosec/ica-unofficial) |
| **Contact Email** | [anbuinfosec@gmail.com](mailto:anbuinfosec@gmail.com) |

> ⭐ If `ica-unofficial` helps your project, star the repo on [GitHub](https://github.com/anbuinfosec/ica-unofficial) and join the **[AnbuSoft Telegram Channel](https://t.me/AnbuSoft)** for updates, tools, and releases!

---

## ⚠️ Disclaimer

This is an unofficial library built for educational and automation purposes. It is not affiliated with, endorsed by, or officially supported by Instagram or Meta. Respect Instagram's Terms of Service and rate limits.

## 📄 License

[MIT](./LICENSE) © **Mohammad Alamin** ([@anbuinfosec](https://github.com/anbuinfosec)) — [anbuinfosec.com.bd](https://anbuinfosec.com.bd)
