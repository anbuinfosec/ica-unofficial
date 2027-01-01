# `ica-unofficial` API Documentation (v1.0.0)

Complete reference and cookbook for `ica-unofficial` — Dual-Mode (App + Web) Instagram Chat, Direct Messaging, Media Downloader, Real-Time MQTT & GraphQL API for Node.js (18+).

Every method supports **both `async/await` (Promises) and Node-style callbacks `(err, data)`**.

---

## Table of Contents

1. [Installation & Quick Start](#installation--quick-start)
2. [Authentication, Session Persistence & Options](#authentication-session-persistence--options)
3. [Transport Modes (App + Web) & Account Lifecycle](#transport-modes-app--web--account-lifecycle)
4. [Real-Time MQTT Listener (`listenMqtt`)](#real-time-mqtt-listener-listenmqtt)
5. [Direct Messaging & Media Uploads](#direct-messaging--media-uploads)
6. [Inbox, Threads & Group Management](#inbox-threads--group-management)
7. [Profile, Users & Social Graph](#profile-users--social-graph)
8. [Search, Hashtags & Locations](#search-hashtags--locations)
9. [Reels, Stories, Posts & Profile Downloads](#reels-stories-posts--profile-downloads)
10. [Feeds & Media Interactions](#feeds--media-interactions)
11. [Stories & Highlights](#stories--highlights)
12. [352-Operation GraphQL Catalog & Low-Level HTTP](#352-operation-graphql-catalog--low-level-http)
13. [Error Handling & Best Practices](#error-handling--best-practices)
14. [TypeScript Usage](#typescript-usage)
15. [Complete Bot Example](#complete-bot-example)

---

## Installation & Quick Start

```bash
npm install ica-unofficial
```

```javascript
const login = require("ica-unofficial");

async function main() {
  const api = await login({ appStatePath: "./appstate.json" });
  const me = await api.getCurrentUser();
  console.log(`Logged in as @${me.username} (${api.getCurrentUserID()})`);
}

main().catch(console.error);
```

---

## Authentication, Session Persistence & Options

`login(credentials, options?, callback?)` supports four credential formats:

### 1. From `appstate.json` File Path (`appStatePath` or `sessionFile`)

```javascript
const login = require("ica-unofficial");

const api = await login(
  { appStatePath: "./appstate.json" }, // alias: { sessionFile: "./appstate.json" }
  {
    mode: "auto",
    listenEvents: true,
    selfListen: false,
    logLevel: "silent"
  }
);
```

### 2. From In-Memory `appState` (Serialized State or Cookies Array)

```javascript
const fs = require("fs");
const login = require("ica-unofficial");

const appState = JSON.parse(fs.readFileSync("./appstate.json", "utf8"));
const api = await login({ appState }, { mode: "web" });
```

### 3. From Exported Browser Cookies (`cookies`)

```javascript
const login = require("ica-unofficial");

const browserCookies = [
  { name: "sessionid", value: "YOUR_SESSION_ID", domain: ".instagram.com", path: "/" },
  { name: "ds_user_id", value: "1234567890", domain: ".instagram.com", path: "/" },
  { name: "csrftoken", value: "YOUR_CSRF_TOKEN", domain: ".instagram.com", path: "/" },
  { name: "mid", value: "YOUR_MID", domain: ".instagram.com", path: "/" }
];

const api = await login({ cookies: browserCookies });
```

### 4. Username & Password (Mobile API with Automatic Web Fallback)

```javascript
const fs = require("fs");
const login = require("ica-unofficial");

const api = await login(
  {
    username: "myuser",
    password: "mypassword",
    twofactor: "" // Optional 6-digit 2FA code if enabled
  },
  { autoRetry: true }
);

// Save session so future runs do not need password login
fs.writeFileSync("./appstate.json", JSON.stringify(api.getAppState(), null, 2));
```

### Callback Style vs. Promise Style

```javascript
// Callback style (fb-chat-api compatible)
login({ appStatePath: "./appstate.json" }, { logLevel: "warn" }, (err, api) => {
  if (err) return console.error("Login failed:", err.message);
  console.log("Logged in as:", api.getCurrentUserID());
});

// Promise / async-await style
const api = await login({ appStatePath: "./appstate.json" }, { logLevel: "warn" });
```

### `LoginOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `mode` | `"auto" \| "web" \| "app"` | `"auto"` | Transport mode. `"auto"` picks Web GraphQL/MQTT for browser cookies and App REST for mobile tokens. |
| `listenEvents` | `boolean` | `true` | Emit thread/group `action_log` events in `listenMqtt`. |
| `selfListen` | `boolean` | `false` | Emit messages sent by the logged-in account itself. |
| `autoMarkRead` | `boolean` | `false` | Automatically mark incoming messages as seen. |
| `autoMarkDelivery` | `boolean` | `false` | Automatically mark incoming messages as delivered. |
| `online` | `boolean` | `true` | Report online presence on MQTT connect. |
| `pollInterval` | `number` | `2000` | Minimum interval in ms (clamped to `>= 1000`) for fallback polling if used. |
| `logLevel` | `string` | `"silent"` | `npmlog` verbosity: `"silent"`, `"error"`, `"warn"`, `"info"`, `"verbose"`. |
| `logRecordSize` | `number` | `100` | Maximum `npmlog` record buffer size. |
| `userAgent` | `string` | Android IG UA | Custom User-Agent string for mobile API requests. |
| `proxy` | `string` | `undefined` | Optional HTTP/HTTPS proxy URL. |
| `forceLogin` | `boolean` | `false` | Force fresh authentication. |
| `autoRetry` | `boolean` | `true` | Fall back to web login if mobile API login fails. |

### Updating Options at Runtime (`api.setOptions`)

```javascript
api.setOptions({
  selfListen: true,
  autoMarkRead: true,
  logLevel: "info"
});
```

---

## Transport Modes (App + Web) & Account Lifecycle

Both App (`i.instagram.com`) and Web (`www.instagram.com` + `wss://edge-chat.instagram.com/chat`) share the same cookie jar.

### `api.getMode()` & `api.setMode(mode)`

```javascript
console.log("Current mode:", api.getMode()); // "auto" | "web" | "app"

api.setMode("web");
// Perform Web GraphQL calls...

api.setMode("auto");
```

### `api.getCurrentUserID()` & `api.getAppState()`

```javascript
const fs = require("fs");

const myId = api.getCurrentUserID();
console.log("Logged-in User ID:", myId);

// Persist current cookies + device metadata
const state = api.getAppState();
fs.writeFileSync("./appstate.json", JSON.stringify(state, null, 2));
```

### `api.logout()` & `api.sendRecoveryEmail(query)`

```javascript
// Send account recovery email for a username or email
await api.sendRecoveryEmail("myuser@example.com");

// Log out and invalidate the current session
await api.logout();
```

---

## Real-Time MQTT Listener (`listenMqtt`)

`api.listenMqtt(callback)` (aliased as `api.listen(callback)`) connects directly to `wss://edge-chat.instagram.com/chat` using `MQIsdp` framing, `/ig_sub_iris` sync, keepalive pings, deduplication, and automatic reconnection. It returns a `stop()` function for clean shutdown.

```javascript
const stop = api.listenMqtt(async (err, event) => {
  if (err) {
    if (err.code === "MQTT_AUTH_FAILED") {
      console.error("Session expired (CONNACK 4/5). Refresh appstate.json!");
    } else {
      console.error("MQTT error:", err.message);
    }
    return;
  }

  // 1. Handle group / thread action log events
  if (event.type === "event") {
    console.log(`[EVENT ${event.logMessageType}] ${event.logMessageBody}`);
    return;
  }

  // 2. Handle regular DM messages
  console.log(`[${event.threadID}] ${event.senderID}: ${event.body}`);

  // Check if message is a reply to an earlier message
  if (event.messageReply) {
    console.log(`  ↳ Replying to ${event.messageReply.messageID}: "${event.messageReply.body}"`);
  }

  // Check attachments (shared Reels, Posts, photos, videos, audio, links)
  if (event.attachments.length > 0) {
    for (const att of event.attachments) {
      console.log(`  📎 Attachment [${att.type}]: ${att.url || "(no url)"}`);
    }
  }

  // Check @mentions
  if (event.mentions.length > 0) {
    console.log("  🏷️ Mentioned user IDs:", event.mentions);
  }
});

// Cleanly disconnect when shutting down
process.on("SIGINT", () => {
  stop();
  process.exit(0);
});
```

### Normalized `MessageEvent` Fields

| Field | Type | Description |
| --- | --- | --- |
| `type` | `"message" \| "event"` | Regular message vs. thread action log event. |
| `threadID` | `string` | Thread ID (39-digit Direct v2 ID). |
| `messageID` | `string` | Unique item ID. |
| `senderID` | `string` | Numeric sender user ID. |
| `body` | `string` | Extracted from `item.text`, `item.link.text`, or `item.placeholder.message`. |
| `timestamp` | `number` | Unix timestamp (ms). |
| `isGroup` | `boolean` | Whether the thread is a group chat. |
| `threadName` | `string` | Thread title (if available). |
| `messageType` | `string` | Raw Instagram item type (e.g. `text`, `media`, `clip`, `link`, `action_log`). |
| `mentions` | `string[]` | Mentioned user IDs. |
| `attachments` | `Array<{ type, url?, shortcode? }>` | Links, shared Reels, shared Posts, XMA shares, photos, videos, audio. |
| `messageReply` | `object \| undefined` | `{ messageID, senderID, body, timestamp, attachments }` when replying to a message. |
| `logMessageType` | `string \| undefined` | `log:subscribe`, `log:unsubscribe`, `log:thread-name`, `log:thread-icon`, `log:admin-added`, `log:admin-removed`. |
| `logMessageBody` | `string \| undefined` | Human-readable description of the thread event. |

---

## Direct Messaging & Media Uploads

### `api.sendMessage(message, threadID)`

Supports text, photos, MP4 videos, buffers, multiple attachments, links, and stickers.
- **Text** is sent over real-time MQTT (`/ig_send_message`) when connected, with App REST fallback.
- **Photos & Videos** upload via `rupload.instagram.com/messenger_image` or `messenger_video` and deliver via `IGDirectMediaSendMutation`, automatically resolving 39-digit `thread_id` → 17-digit `thread_fbid`.

```javascript
const fs = require("fs");

// 1. Plain text
const sent = await api.sendMessage("Hello from ica-unofficial!", threadID);
console.log("Sent item ID:", sent?.payload?.item_id);

// 2. Single photo or video by file path (with optional text caption)
await api.sendMessage(
  {
    body: "Check out this video!",
    attachment: "./downloads/reel.mp4" // .jpg, .png, .webp, .gif, .mp4, .mov
  },
  threadID
);

// 3. In-memory Buffer or explicit metadata object
const imgBuffer = fs.readFileSync("./photo.png");
await api.sendMessage(
  {
    body: "Sent from Buffer",
    attachment: {
      buffer: imgBuffer,
      filename: "photo.png",
      contentType: "image/png"
    }
  },
  threadID
);

// 4. Multiple attachments in one call
await api.sendMessage(
  {
    body: "Here are both files:",
    attachments: ["./photo1.jpg", "./clip.mp4"]
  },
  threadID
);

// 5. Link preview message
await api.sendMessage(
  {
    body: "Read the docs:",
    url: "https://github.com/anbuinfosec/ica-unofficial"
  },
  threadID
);

// 6. Sticker message
await api.sendMessage({ sticker_id: "369239263222822" }, threadID);
```

### `api.sendDirectMessage(optionsOrThreadID, text?)`

Convenient wrapper around `sendMessage` accepting either positional arguments or an options object:

```javascript
// Positional form
await api.sendDirectMessage(threadID, "Hey there!");

// Object form
await api.sendDirectMessage({
  threadId: threadID,
  text: "Hey there from options object!"
});
```

### `api.sendToGroup(groupId, message)` & `api.broadcastMessage(message, threadIds)`

```javascript
// Send a text or media message to a group thread
await api.sendToGroup(groupThreadID, "Good morning everyone!");
await api.sendToGroup(groupThreadID, { body: "Agenda:", attachment: "./agenda.jpg" });

// Broadcast a text message to multiple threads
await api.broadcastMessage("Announcement: server maintenance at midnight.", [
  threadID1,
  threadID2
]);
```

### `api.uploadAttachment(attachments)`

Upload one or more photos (file path, `Buffer`, or `ReadableStream`) via `/api/v1/upload/photo/` and receive `{ upload_id, ... }`:

```javascript
const uploads = await api.uploadAttachment(["./image1.jpg", "./image2.jpg"]);
console.log("Upload IDs:", uploads.map((u) => u.upload_id));
```

### `api.sendReaction(threadID, itemID, emoji?, remove?)`

React or remove a reaction on any DM message over real-time MQTT:

```javascript
// Add a reaction (defaults to "❤️")
await api.sendReaction(threadID, messageID, "🔥");

// Remove the reaction
await api.sendReaction(threadID, messageID, "🔥", true);
```

### `api.deleteThreadItem(threadID, itemID)`

Unsend a message over real-time MQTT (with REST fallback):

```javascript
// Positional form
await api.deleteThreadItem(threadID, messageID);

// Object form
await api.deleteThreadItem({ threadId: threadID, itemId: messageID });
```

### `api.markAsRead`, `api.markItemSeen`, `api.markAsDelivered` & `api.sendTypingIndicator`

```javascript
// Mark a message as seen (MQTT with REST fallback)
await api.markAsRead(threadID, messageID);

// Direct REST mark-item-seen
await api.markItemSeen(threadID, messageID);

// Mark a message as delivered
await api.markAsDelivered(threadID, messageID);

// Show typing indicator, then stop it
await api.sendTypingIndicator(threadID, true);
await new Promise((r) => setTimeout(r, 2000));
await api.sendTypingIndicator(threadID, false);
```

---

## Inbox, Threads & Group Management

### `api.getInbox()` & `api.getThread(threadID)`

```javascript
// Fetch DM inbox threads (Web GraphQL PolarisDirectInboxQuery + App REST fallback)
const inbox = await api.getInbox();
for (const thread of inbox.inbox.threads) {
  console.log(thread.thread_id, thread.thread_title || "(DM)", thread.users?.length, "users");
}

// Fetch a specific thread's metadata and recent messages
const thread = await api.getThread(threadID);
console.log("Thread title:", thread.thread?.thread_title);
console.log("Recent items:", thread.thread?.items?.length);
```

### `api.getThreadByParticipants()`, `api.getRankedRecipients(options?)` & `api.getPresence()`

```javascript
// Fetch threads from Direct inbox
const threads = await api.getThreadByParticipants();

// Get top ranked DM recipients (share sheet / nullstate)
const ranked = await api.getRankedRecipients({ count: 20 });
console.log("Ranked recipients:", ranked.ranked_recipients.length);

// Check online/active presence of followed users
const presence = await api.getPresence();
console.log("Presence map:", presence);
```

### Group Thread Actions

> **Note:** `createGroupThread` requires a mobile app session (`username` + `password` login). It is intentionally blocked in browser-cookie mode to protect your web `sessionid` from invalidation.

```javascript
// Create a new group thread (requires at least 2 user IDs and a mobile session)
const group = await api.createGroupThread(["111111111", "222222222"], "Weekend Trip");

// Rename a group thread
await api.updateThreadTitle(threadID, "New Group Name");
// Alias with fb-chat-api argument order: setTitle(newTitle, threadID)
await api.setTitle("New Group Name", threadID);

// Add or remove participants
await api.addUserToThread("333333333", threadID);
await api.removeUserFromThread("333333333", threadID);
await api.removeUserFromGroup("333333333", threadID);

// Leave a group thread
await api.leaveThread(threadID);

// Approve or decline a pending message request thread
await api.approveThread(pendingThreadID);
await api.declineThread(pendingThreadID);

// Mute or unmute notifications for a thread
await api.muteThread(threadID);
await api.unmuteThread(threadID);
```

---

## Profile, Users & Social Graph

### Profile Lookups

```javascript
// Logged-in user summary ({ pk, username, full_name, fbid })
const me = await api.getCurrentUser();
console.log(me);

// Normalized full profile (accepts @username, username, numeric user ID, or profile URL)
const profile = await api.getProfileInfo("@instagram");
console.log({
  id: profile.id,
  username: profile.username,
  full_name: profile.full_name,
  followers: profile.followers,
  following: profile.following,
  posts: profile.posts,
  is_verified: profile.is_verified,
  is_private: profile.is_private,
  hd_profile_pic_url: profile.hd_profile_pic_url
});

// Raw profile payload by numeric user ID
const rawUser = await api.getUserInfo("25025320");

// Lookup user by username
const byUsername = await api.getUserInfoByUsername("instagram");
```

### Followers & Following

```javascript
const followers = await api.getUserFollowers("25025320");
console.log("Followers batch:", followers.users?.length);

const following = await api.getUserFollowing("25025320");
console.log("Following batch:", following.users?.length);
```

### Follow, Unfollow, Block, Unblock, Mute & Friendships

```javascript
// Follow / Unfollow (accepts user ID or @username)
await api.followUser("@instagram");
await api.unfollowUser("@instagram");
await api.unfollow("25025320"); // numeric user ID alias

// Block / Unblock
await api.blockUser("123456789");
await api.unblockUser("@someuser"); // accepts user ID or @username
await api.unblock("123456789");     // numeric user ID alias

// Mute / Unmute posts & stories from a user
await api.muteUser("123456789");
await api.unmuteUser("123456789");

// Remove someone from your followers
await api.removeFollower("123456789");

// Inspect friendship status with one or many users
const status = await api.showFriendship("25025320");
const statuses = await api.showManyFriendships(["25025320", "123456789"]);

// Manage incoming follow requests (for private accounts)
const pending = await api.getPendingFriendRequests();
await api.approveFriendRequest("123456789");
await api.ignoreFriendRequest("987654321");
```

---

## Search, Hashtags & Locations

### Search Users, Hashtags & Locations

```javascript
// Search users (PolarisSearchBoxRefetchableQuery + REST fallback)
const users = await api.searchUsers("instagram");
console.log("Top user matches:", users);

// Search hashtags
const tags = await api.searchHashtags("photography");
console.log("Hashtag matches:", tags);

// Search places by text query
const places = await api.searchLocations("New York");
console.log("Location matches:", places);

// Search places by GPS coordinates (latitude, longitude)
const nearby = await api.searchLocationsByCoordinates(40.7128, -74.006);
console.log("Nearby places:", nearby);
```

### Hashtag Feeds, Info & Follow

```javascript
const tagInfo = await api.getHashtagInfo("nature");
const tagFeed = await api.getHashtagFeed("nature");
const tagStories = await api.getHashtagStories("nature");
const relatedTags = await api.getRelatedHashtags("nature");

await api.followHashtag("nature");
await api.unfollowHashtag("nature");
```

### Location Feeds & Info

```javascript
const locId = "212988663"; // e.g., New York, NY

const locInfo = await api.getLocationInfo(locId);
const locFeed = await api.getLocationFeed(locId);
const locFeedAlt = await api.getLocationFeedByLocation(locId);
const locStories = await api.getLocationStories(locId);
const relatedLocs = await api.getRelatedLocations(locId);
```

---

## Reels, Stories, Posts & Profile Downloads

All downloaders return both the in-memory `buffer` and (when `outputPath` / `outputDir` is provided) the saved file `path`. If `outputPath` is omitted (`null`), nothing is written to disk.

### `api.getMediaByUrl(urlOrShortcode)`

Resolves `/reel/...`, `/p/...`, `/tv/...`, `/share/...`, and `instagr.am/...` links and returns normalized metadata plus direct HD `assets[]`:

```javascript
const media = await api.getMediaByUrl("https://www.instagram.com/reel/DhqWAJaP_k0/");
console.log({
  mediaId: media.mediaId,
  shortcode: media.shortcode,
  mediaType: media.mediaType, // "photo" | "video" | "carousel"
  username: media.username,
  caption: media.caption,
  likes: media.likes,
  comments: media.comments,
  plays: media.plays,
  assets: media.assets // [{ index, type, ext, url, thumbnailUrl }]
});
```

### `api.downloadReel(urlOrShortcode, outputPath?)`

```javascript
// Save to a directory (auto-named reel_<shortcode>.mp4)
const reel = await api.downloadReel("https://www.instagram.com/reel/DhqWAJaP_k0/", "./downloads/reels");
console.log("Saved to:", reel.path, "Size:", reel.size, "bytes");

// Save to an exact file path
await api.downloadReel("DhqWAJaP_k0", "./downloads/my_reel.mp4");

// In-memory Buffer only (no file written to disk)
const reelMem = await api.downloadReel("https://www.instagram.com/reel/DhqWAJaP_k0/");
await api.sendMessage(
  {
    body: `Reel by @${reelMem.username}`,
    attachment: { buffer: reelMem.buffer, filename: "reel.mp4", contentType: "video/mp4" }
  },
  threadID
);
```

### `api.downloadPost(urlOrShortcode, outputDir?)`

Downloads a single photo, video, or every slide of a multi-item carousel:

```javascript
const post = await api.downloadPost("https://www.instagram.com/p/SHORTCODE/", "./downloads/posts");
console.log(`Downloaded ${post.files.length} slide(s) from @${post.username}`);
for (const file of post.files) {
  console.log(`  [${file.index + 1}] ${file.type} -> ${file.path} (${file.size} bytes)`);
}
```

### `api.downloadStory(target, outputDir?)`

Downloads active stories for a user, a specific story URL, or an entire Highlight reel:

```javascript
// All active stories of @instagram
const stories = await api.downloadStory("@instagram", "./downloads/stories");
console.log(`Downloaded ${stories.count} active stories`);

// Specific story URL
await api.downloadStory("https://www.instagram.com/stories/instagram/3456789012345678901/", "./downloads/stories");

// Highlight reel URL
await api.downloadStory("https://www.instagram.com/stories/highlights/17987654321012345/", "./downloads/highlights");
```

### `api.downloadProfilePhoto(usernameOrIdOrUrl, outputPath?)`

```javascript
const pfp = await api.downloadProfilePhoto("@instagram", "./downloads/pfp");
console.log(`Saved HD avatar for @${pfp.username} -> ${pfp.path} (${pfp.size} bytes)`);
```

### `api.downloadMedia(urlOrTarget, outputPath?)`

Universal auto-detecting downloader for Reels, Posts, Carousels, Share links (`/share/...`), Stories, Highlights, and Profile Photos:

```javascript
const res = await api.downloadMedia("https://www.instagram.com/share/BAabcdef12", "./downloads");
console.log("Detected kind:", res.kind); // "reel" | "post" | "story" | "highlight" | "profile_photo"

// Works cleanly with both single-file and multi-file results
const savedPath = res.path || res.files?.[0]?.path;
console.log("Saved file:", savedPath);
```

---

## Feeds & Media Interactions

### Feeds

```javascript
// Home timeline feed (Web GraphQL PolarisFeedTimelineRootV2Query + REST fallback)
const homeFeed = await api.getFeed({ count: 10 });
// Paginate with cursor if returned:
// const nextPage = await api.getFeed({ count: 10, after: cursor });

// User profile posts feed (accepts @username or user ID; defaults to logged-in user)
const userPosts = await api.getUserFeed("@instagram", { count: 12 });

// Stories tray & Reels feed
const storyTray = await api.getStoryFeed();
const reelsFeed = await api.getReelsFeed();

// Explore, Saved, Liked, and Tag feeds
const explore = await api.getExploreFeed();
const saved = await api.getSavedFeed();
const liked = await api.getLikedFeed();
const tagFeed = await api.getTagFeed("travel");
```

### Media Info, Edit, Delete, Like, Save & Comments

```javascript
const mediaId = "3456789012345678901";
const mediaUrl = "https://www.instagram.com/reel/DhqWAJaP_k0/";

// Fetch raw media info
const info = await api.getMediaInfo(mediaId);

// Like / Unlike (accepts numeric media ID or Instagram post/reel URL)
await api.likeMedia(mediaUrl);
await api.unlikeMedia(mediaUrl);

// Save / Unsave (accepts numeric media ID or Instagram post/reel URL)
await api.saveMedia(mediaUrl);
await api.unsaveMedia(mediaUrl);

// List likers and comments
const likers = await api.getMediaLikers(mediaId);
const comments = await api.getMediaComments(mediaId);

// Post and delete a comment
const commentRes = await api.commentOnMedia(mediaId, "Awesome shot! 🔥");
const commentId = commentRes?.body?.comment?.pk || commentRes?.comment?.pk;
if (commentId) {
  await api.deleteMediaComment(mediaId, commentId);
}

// Edit caption or delete your own media
await api.editMedia(mediaId, "Updated caption ✨");
await api.deleteMedia(mediaId);
```

---

## Stories & Highlights

### Active Stories

```javascript
// Fetch active stories or a highlight reel (accepts @username, user ID, story URL, or highlight URL)
const userStories = await api.getUserStory("@instagram");
console.log("Story items:", userStories.items?.length);

// View who watched your story
const viewers = await api.getStoryViewers("3456789012345678901");

// Mark a single story item as seen (Web GraphQL PolarisStoriesV3SeenMutation)
await api.markStorySeen(
  userStories.reelId,
  userStories.items[0].id,
  Math.floor(Date.now() / 1000)
);

// Mark multiple stories as seen
await api.markStoriesSeen(["3456789012345678901_25025320"]);

// React to a story with an emoji
await api.reactToStory("3456789012345678901", "🔥");
```

### Highlights

```javascript
const userId = "25025320";

// Get highlights tray for a user
const tray = await api.getHighlightsTray(userId);
const highlights = await api.getHighlights(userId);

// Fetch items inside a specific highlight reel
const highlight = await api.getHighlightById("highlight:17987654321012345");

// Create a new highlight reel from story media IDs
const created = await api.createHighlight(
  ["3456789012345678901", "3456789012345678902"],
  "Travel 2026",
  "3456789012345678901" // cover media ID
);

// Edit an existing highlight reel
await api.editHighlight("highlight:17987654321012345", {
  title: "Travel 2026 ✈️",
  added: ["3456789012345678903"],
  removed: ["3456789012345678902"],
  coverId: "3456789012345678901"
});

// Delete a highlight reel
await api.deleteHighlight("highlight:17987654321012345");
```

---

## 352-Operation GraphQL Catalog & Low-Level HTTP

`ica-unofficial` ships with **352** compiled Instagram Web GraphQL operations in `utils/graphql-catalog.json`.

### `api.listGraphqlOperations`, `api.graphqlByName`, `api.graphql` & `api.graphqlCatalog`

```javascript
// 1. Inspect catalog size
console.log("Total GraphQL operations:", Object.keys(api.graphqlCatalog).length); // 352

// 2. Search operations by keyword (case-insensitive)
const commentOps = api.listGraphqlOperations("Comment");
console.log(commentOps.slice(0, 5));
// [{ name: "...", docId: "...", kind: "query"|"mutation", path: "/graphql/query" }, ...]

// 3. Execute any operation by its catalog name
const viewerSettings = await api.graphqlByName("PolarisViewerSettingsQuery", {
  __relay_internal__pv__IGDHideSeenWhenReadReceiptsOffGKrelayprovider: false
});
console.log(viewerSettings.data);

// 4. Execute a custom GraphQL query definition directly
const customRes = await api.graphql(
  { docId: "8845758582119845", friendlyName: "PolarisProfilePageContentQuery" },
  { id: "25025320", render_surface: "PROFILE" }
);
console.log(customRes.data);
```

### Low-Level `api.httpGet` & `api.httpPost`

Make authenticated requests with the active session cookies and headers:

```javascript
// GET request to an Instagram API endpoint
const resGet = await api.httpGet(
  "/api/v1/users/web_profile_info/",
  { username: "instagram" },
  { "x-ig-app-id": "936619743392459" }
);

// POST request with form data
const resPost = await api.httpPost(
  "/api/v1/web/friendships/25025320/follow/",
  { _csrftoken: api.getAppState().csrfToken }
);

// Pass notAPI = true to hit a full external/custom URL via ctx.request.send
const rawPage = await api.httpGet(
  "https://www.instagram.com/instagram/",
  {},
  {},
  null,
  true
);
```

---

## Error Handling & Best Practices

### 1. Handle Expired Sessions Gracefully

When Instagram expires a `sessionid` cookie, `listenMqtt` receives `CONNACK` code `4` or `5` and emits an error with `err.code === "MQTT_AUTH_FAILED"`:

```javascript
const stop = api.listenMqtt((err, event) => {
  if (err) {
    if (err.code === "MQTT_AUTH_FAILED") {
      console.error("Session expired! Re-export appstate.json or log in again.");
      stop();
    } else {
      console.error("Transient MQTT error:", err.message);
    }
    return;
  }
  // handle event...
});
```

### 2. Avoid Rate Limits & Account Locks

- Reuse a saved `appstate.json` instead of logging in with username/password on every restart.
- Keep `selfListen: false` unless your bot explicitly ignores its own commands (to avoid infinite echo loops).
- Add small delays between bulk social actions (`followUser`, `likeMedia`, `broadcastMessage`).

---

## TypeScript Usage

Full type definitions are bundled in `index.d.ts`:

```ts
import login, { IcaApi, LoginOptions, MessageEvent, ProfileInfo } from "ica-unofficial";

async function start(): Promise<void> {
  const options: LoginOptions = {
    mode: "auto",
    listenEvents: true,
    selfListen: false
  };

  const api: IcaApi = await login({ appStatePath: "./appstate.json" }, options);

  const profile: ProfileInfo = await api.getProfileInfo("@instagram");
  console.log(`@${profile.username} has ${profile.followers.toLocaleString()} followers`);

  const stop = api.listenMqtt(async (err: Error | null, event?: MessageEvent) => {
    if (err || !event || event.type !== "message") return;

    if (event.body === "!ping") {
      await api.sendMessage("Pong!", event.threadID);
    }
  });

  process.on("SIGINT", () => {
    stop();
    process.exit(0);
  });
}

start().catch(console.error);
```

---

## Complete Bot Example

A ready-to-run bot combining MQTT listening, replies, reactions, typing indicators, profile lookup, and universal media downloading:

```javascript
"use strict";

const login = require("ica-unofficial");

async function main() {
  const api = await login(
    { appStatePath: process.env.INSTAGRAM_APP_STATE_PATH || "./appstate.json" },
    {
      mode: "auto",
      listenEvents: true,
      selfListen: false,
      autoMarkRead: true
    }
  );

  const me = await api.getCurrentUser();
  console.log(`Bot online as @${me.username} [ID: ${api.getCurrentUserID()}]`);

  const stop = api.listenMqtt(async (err, event) => {
    if (err) {
      console.error("MQTT error:", err.message);
      return;
    }

    if (event.type !== "message" || !event.body) return;
    const text = event.body.trim();

    try {
      if (text === "!ping") {
        await api.sendReaction(event.threadID, event.messageID, "⚡");
        await api.sendMessage("🏓 Pong!", event.threadID);
      } else if (text.startsWith("!profile ")) {
        const target = text.slice(9).trim();
        await api.sendTypingIndicator(event.threadID, true);
        const p = await api.getProfileInfo(target);
        await api.sendTypingIndicator(event.threadID, false);
        await api.sendMessage(
          `📸 @${p.username} (${p.full_name})\n👥 Followers: ${p.followers.toLocaleString()}\n🖼️ Posts: ${p.posts.toLocaleString()}`,
          event.threadID
        );
      } else if (text.startsWith("!dl ")) {
        const url = text.slice(4).trim();
        await api.sendReaction(event.threadID, event.messageID, "⏳");
        const res = await api.downloadMedia(url, "./downloads");
        const file = res.path || res.files?.[0]?.path;
        if (file) {
          await api.sendMessage({ body: `✅ Downloaded (${res.kind})`, attachment: file }, event.threadID);
          await api.sendReaction(event.threadID, event.messageID, "✅");
        }
      }
    } catch (cmdErr) {
      await api.sendMessage(`❌ Error: ${cmdErr.message}`, event.threadID);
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
```
