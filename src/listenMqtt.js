"use strict";

/**
 * Real-time MQTT message listener for Instagram DM (wss://edge-chat.instagram.com/chat)
 * Modeled after facebook-api-mcp / fb-chat-api MQTT architecture.
 * Parses /ig_message_sync Iris delta patches into normalized Goat Bot events.
 */

const IgMqttClient = require("../utils/mqtt-client");

module.exports = function(defaultFuncs, api, ctx) {
  return function listenMqtt(callback) {
    if (!callback || typeof callback !== "function") {
      throw new Error("listenMqtt requires a callback function");
    }

    const mqttClient = new IgMqttClient(ctx);
    ctx.mqttClient = mqttClient;

    // Deduplicate message IDs across reconnects
    const seenMessageIds = new Set();
    const MAX_SEEN_IDS = 5000;
    const markSeen = (id) => {
      if (!id) return;
      seenMessageIds.add(String(id));
      if (seenMessageIds.size > MAX_SEEN_IDS) {
        const oldest = seenMessageIds.values().next().value;
        seenMessageIds.delete(oldest);
      }
    };

    const buildEventFromItem = (threadID, item, threadMeta = null) => {
      const senderID = item.user_id != null ? String(item.user_id) : "";
      const itemTimestamp = parseInt(item.timestamp, 10) || Date.now() * 1000;

      const extractedText =
        item.text ||
        item.link?.text ||
        item.placeholder?.message ||
        "";

      const event = {
        type: "message",
        threadID: String(threadID),
        messageID: String(item.item_id || ""),
        body: extractedText,
        senderID,
        author: senderID,
        timestamp: itemTimestamp,
        attachments: [],
        isGroup: Boolean(threadMeta?.is_group || threadMeta?.thread_type === "group"),
        threadName: threadMeta?.thread_title || "",
        messageType: item.item_type || "text",
        mentions: [],
        _raw: item,
        _thread: threadMeta
      };

      // Extract @username mentions
      if (extractedText) {
        const mentionPattern = /@([\w.]+)/g;
        let match;
        while ((match = mentionPattern.exec(extractedText)) !== null) {
          const username = match[1].toLowerCase();
          if (threadMeta?.users && Array.isArray(threadMeta.users)) {
            const mentionedUser = threadMeta.users.find(
              u => u.username && u.username.toLowerCase() === username
            );
            if (mentionedUser && mentionedUser.pk) {
              const uid = String(mentionedUser.pk);
              if (!event.mentions.includes(uid)) event.mentions.push(uid);
            }
          }
        }
      }

      // Extract sender info if threadMeta is available
      if (threadMeta?.users && Array.isArray(threadMeta.users)) {
        const sender = threadMeta.users.find(u => String(u.pk) === senderID);
        if (sender) {
          event.senderName = sender.full_name || sender.username;
          event.senderUsername = sender.username;
        }
      }

      // Handle replied_to_message
      if (item.replied_to_message) {
        const repliedMsg = item.replied_to_message;
        const replyAtts = [];
        if (repliedMsg.link?.link_context?.link_url) {
          replyAtts.push({ type: "link", url: repliedMsg.link.link_context.link_url });
        }
        if (repliedMsg.clip?.clip?.code) {
          replyAtts.push({ type: "reel", shortcode: repliedMsg.clip.clip.code, url: `https://www.instagram.com/reel/${repliedMsg.clip.clip.code}/` });
        }
        if (repliedMsg.media_share?.code) {
          replyAtts.push({ type: "post", shortcode: repliedMsg.media_share.code, url: `https://www.instagram.com/p/${repliedMsg.media_share.code}/` });
        }
        if (Array.isArray(repliedMsg.xma_media_share) && repliedMsg.xma_media_share[0]?.target_url) {
          replyAtts.push({ type: "share", url: repliedMsg.xma_media_share[0].target_url });
        }

        event.messageReply = {
          messageID: String(repliedMsg.item_id || ""),
          senderID: repliedMsg.user_id != null ? String(repliedMsg.user_id) : "",
          body: repliedMsg.text || repliedMsg.link?.text || "",
          timestamp: repliedMsg.timestamp,
          attachments: replyAtts
        };
        if (repliedMsg.user_id != null) {
          const repliedUid = String(repliedMsg.user_id);
          if (!event.mentions.includes(repliedUid)) event.mentions.push(repliedUid);
        }
      }

      // Handle action_log events
      if (item.item_type === "action_log" && item.action_log) {
        const actionLog = item.action_log;
        const description = actionLog.description || "";
        const lowerDesc = description.toLowerCase();

        event.type = "event";
        event.body = description;
        event.logMessageBody = description;

        if (lowerDesc.includes("joined") || lowerDesc.includes("added")) {
          event.logMessageType = "log:subscribe";
          const participantIDs = [];
          if (Array.isArray(actionLog.bold)) {
            for (const bold of actionLog.bold) {
              if (bold.user && bold.user.pk) {
                const uid = String(bold.user.pk);
                if (!participantIDs.includes(uid)) participantIDs.push(uid);
              }
            }
          }
          event.logMessageData = { addedParticipants: participantIDs };
          event.participantIDs = participantIDs;
        } else if (lowerDesc.includes("left") || lowerDesc.includes("removed")) {
          event.logMessageType = "log:unsubscribe";
          event.logMessageData = { leftParticipantFbId: senderID };
        } else if (lowerDesc.includes("named the group") || lowerDesc.includes("changed the group name")) {
          event.logMessageType = "log:thread-name";
          event.logMessageData = { name: threadMeta?.thread_title || "" };
        } else if (lowerDesc.includes("group photo") || lowerDesc.includes("group icon")) {
          event.logMessageType = "log:thread-icon";
          event.logMessageData = {};
        } else if (lowerDesc.includes("admin")) {
          event.logMessageType = lowerDesc.includes("removed") ? "log:admin-removed" : "log:admin-added";
          event.logMessageData = { TARGET_ID: senderID };
        } else {
          event.logMessageType = "log:thread-action";
          event.logMessageData = {};
        }
      }

      // Extract attachments
      if (item.link?.link_context?.link_url) {
        event.attachments.push({ type: "link", url: item.link.link_context.link_url });
      }
      if (item.clip?.clip?.code) {
        event.attachments.push({
          type: "reel",
          shortcode: item.clip.clip.code,
          url: `https://www.instagram.com/reel/${item.clip.clip.code}/`
        });
      }
      if (item.media_share?.code) {
        event.attachments.push({
          type: "post",
          shortcode: item.media_share.code,
          url: `https://www.instagram.com/p/${item.media_share.code}/`
        });
      }
      if (Array.isArray(item.xma_media_share) && item.xma_media_share[0]?.target_url) {
        event.attachments.push({ type: "share", url: item.xma_media_share[0].target_url });
      }
      if (item.media_share_url) {
        event.attachments.push({ type: "share", url: item.media_share_url });
      }
      if (item.voice_media) {
        event.attachments.push({
          type: "audio",
          url: item.voice_media.media?.audio?.audio_src
        });
      }
      if (item.visual_media) {
        event.attachments.push({
          type: item.visual_media.media?.media_type === 1 ? "photo" : "video",
          url: item.visual_media.media?.image_versions2?.candidates?.[0]?.url
        });
      }
      if (item.media) {
        const mediaType = item.media.media_type;
        event.attachments.push({
          type: mediaType === 1 ? "photo" : mediaType === 2 ? "video" : "media",
          url: item.media.image_versions2?.candidates?.[0]?.url || item.media.video_versions?.[0]?.url
        });
      }

      return event;
    };

    // Handle Iris /ig_message_sync patches
    mqttClient.on("message_sync", (syncEvt) => {
      if (!syncEvt || !Array.isArray(syncEvt.data)) return;

      // Skip historical catchup patches emitted right after /ig_sub_iris (realtime === false)
      const isCatchup = syncEvt.realtime === false;

      for (const patch of syncEvt.data) {
        if (!patch || !patch.path) continue;

        // Match new item added to a thread: /direct_v2/threads/<threadID>/items/<itemID>
        const itemMatch = patch.path.match(/^\/direct_v2\/threads\/([^/]+)\/items\/([^/]+)$/);
        if (itemMatch && (patch.op === "add" || patch.op === "replace")) {
          const threadID = itemMatch[1];
          const itemID = itemMatch[2];

          if (seenMessageIds.has(itemID)) continue;
          markSeen(itemID);

          if (isCatchup) continue;

          let item = patch.value;
          if (typeof item === "string") {
            try {
              item = JSON.parse(item);
            } catch {
              continue;
            }
          }
          if (!item || typeof item !== "object") continue;
          if (!item.item_id) item.item_id = itemID;

          // Ignore bot's own messages unless selfListen is enabled
          if (String(item.user_id) === String(ctx.userID) && !ctx.globalOptions.selfListen) {
            continue;
          }

          const event = buildEventFromItem(threadID, item, null);

          if (event.type === "event" && ctx.globalOptions.listenEvents === false) {
            continue;
          }

          callback(null, event);
        }
      }
    });

    mqttClient.on("error", (err) => {
      callback(err);
    });

    // Connect immediately
    mqttClient.connect();

    // Return stop function
    return function stopListeningFunc() {
      mqttClient.stop();
      if (ctx.mqttClient === mqttClient) {
        ctx.mqttClient = null;
      }
    };
  };
};
