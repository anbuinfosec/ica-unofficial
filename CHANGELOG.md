# Changelog

All notable changes to `ica-unofficial` are documented in this file.

## [1.0.0] - 2027-01-02

### Added
- **Dual-Mode Engine (App + Web with the same session cookie)**:
  - Seamless support for browser cookie exports (`appState` / `appStatePath` / `cookies` / `sessionFile`) and mobile login (`username` + `password` + `twofactor`).
  - Automatic `auto` mode with `api.getMode()`, `api.setMode("auto" | "web" | "app")`, `request.sendWeb()`, and `request.sendApp()`.
- **Real-Time Instagram WebSocket MQTT (`wss://edge-chat.instagram.com/chat`)**:
  - Native `MQIsdp` MQTT 3.1 transport with Iris message sync (`/ig_sub_iris`, `/ig_message_sync`), keepalive pings, deduplication, and automatic reconnect.
  - Real-time DM actions over MQTT: `sendMessage` (`/ig_send_message`), `sendReaction`, `deleteThreadItem` (unsend), `markAsRead`, and `sendTypingIndicator`.
  - Extracts `item.link.text`, shared Reels (`item.clip`), shared Posts (`item.media_share`), XMA shares (`item.xma_media_share`), mentions, and reply metadata.
- **Native Web DM Photo & Video Upload**:
  - Uploads images (`rupload.instagram.com/messenger_image`) and MP4 videos (`rupload.instagram.com/messenger_video`) and sends them via `IGDirectMediaSendMutation` with automatic 39-digit `thread_id` → 17-digit `thread_fbid` resolution.
- **352 Instagram Web GraphQL Operations**:
  - Complete compiled catalog (`utils/graphql-catalog.json`) of 255 queries, 95 mutations, and 2 subscriptions.
  - `api.graphqlCatalog`, `api.listGraphqlOperations(filter)`, and `api.graphqlByName(name, variables)`.
- **Media, Story, Reel & Profile Downloaders**:
  - `getProfileInfo`, `downloadProfilePhoto`, `getMediaByUrl`, `downloadReel`, `downloadPost`, `getUserStory`, `downloadStory`, `downloadMedia` (universal auto-detector with `/share/...` and `instagr.am` redirect resolution).
- **Social GraphQL Mutations**:
  - `followUser`, `unfollowUser`, `likeMedia`, `unlikeMedia`, `saveMedia`, `unsaveMedia`, `unblockUser`, `markStorySeen`, `getHighlightById`.
- **Full TypeScript Definitions (`index.d.ts`)** and runnable examples.
