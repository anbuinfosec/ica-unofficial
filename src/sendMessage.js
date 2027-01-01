"use strict";

/**
 * Send a message (text, link, sticker, photo, or video) to an Instagram DM thread.
 * Dual-mode:
 * - Text: real-time MQTT (/ig_send_message) when connected, with App REST fallback
 * - Photo / Video: Web rupload (rupload.instagram.com/messenger_image|messenger_video)
 *   + IGDirectMediaSendMutation (doc_id 28887524104237595), with App REST fallback
 */

const axios = require("axios");
const crypto = require("crypto");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const { DOC_IDS } = require("../utils/web-graphql");

function guessMimeAndType(filePath, explicitMime) {
  if (explicitMime) {
    return {
      mime: explicitMime,
      isVideo: explicitMime.startsWith("video/"),
      isImage: explicitMime.startsWith("image/")
    };
  }
  const ext = path.extname(String(filePath || "")).toLowerCase();
  if ([".mp4", ".mov", ".m4v", ".webm", ".avi"].includes(ext)) {
    return { mime: "video/mp4", isVideo: true, isImage: false };
  }
  if (ext === ".png") return { mime: "image/png", isVideo: false, isImage: true };
  if (ext === ".webp") return { mime: "image/webp", isVideo: false, isImage: true };
  if (ext === ".gif") return { mime: "image/gif", isVideo: false, isImage: true };
  return { mime: "image/jpeg", isVideo: false, isImage: true };
}

module.exports = function(defaultFuncs, api, ctx) {
  if (!ctx.threadFbidMap) ctx.threadFbidMap = new Map();

  async function resolveThreadFbid(threadID) {
    const tid = String(threadID);
    // 17-digit FBID is already in slide/GraphQL format
    if (tid.length <= 20) return tid;
    if (ctx.threadFbidMap.has(tid)) return ctx.threadFbidMap.get(tid);

    try {
      const inbox = await api.getInbox();
      for (const t of inbox?.inbox?.threads || []) {
        const fbid = t.thread_fbid || t.thread_v2_id || t._raw?.id;
        if (t.thread_id && fbid) {
          ctx.threadFbidMap.set(String(t.thread_id), String(fbid));
        }
      }
      if (ctx.threadFbidMap.has(tid)) return ctx.threadFbidMap.get(tid);
    } catch {}
    return tid;
  }

  async function uploadAndSendWebMedia(attachment, threadID) {
    let buffer, fileName, explicitMime;

    if (typeof attachment === "string") {
      buffer = fs.readFileSync(attachment);
      fileName = path.basename(attachment);
    } else if (Buffer.isBuffer(attachment)) {
      buffer = attachment;
      fileName = `upload_${Date.now()}.jpg`;
    } else if (attachment && typeof attachment === "object") {
      buffer = attachment.buffer || (attachment.path ? fs.readFileSync(attachment.path) : null);
      fileName = attachment.filename || (attachment.path ? path.basename(attachment.path) : `upload_${Date.now()}.jpg`);
      explicitMime = attachment.contentType || attachment.mimeType;
    }

    if (!buffer || !Buffer.isBuffer(buffer)) {
      throw new Error("Attachment must be a valid file path, Buffer, or { path/buffer } object");
    }

    const { mime, isVideo } = guessMimeAndType(fileName, explicitMime);
    const endpoint = isVideo ? "messenger_video" : "messenger_image";
    const uploadUuid = crypto.randomUUID();
    const tokens = await ctx.request.ensureWebTokens();
    const cookieStr = ctx.state.getCookieHeader("https://www.instagram.com/");
    const csrf = ctx.state.cookieCsrfToken;
    const ua = ctx.state.webUserAgent || "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    // Step 1: Upload raw binary to rupload.instagram.com
    const qs = new URLSearchParams({
      __d: "www",
      __user: "0",
      __a: "1",
      __req: "z",
      dpr: "2",
      __comet_req: "7",
      fb_dtsg: tokens.fbDtsg || "",
      lsd: tokens.lsd || ""
    }).toString();

    const ruploadUrl = `https://rupload.instagram.com/${endpoint}/${uploadUuid}?${qs}`;
    const ruploadHeaders = {
      "User-Agent": ua,
      "Origin": "https://www.instagram.com",
      "Referer": "https://www.instagram.com/",
      "x-entity-type": mime,
      "x-entity-name": fileName,
      "x-entity-length": String(buffer.length),
      "offset": "0",
      "ig-u-ds-user-id": String(ctx.userID),
      "x-ig-d": "www",
      "Cookie": cookieStr,
      ...(isVideo ? { video_type: "FILE_ATTACHMENT" } : { image_type: "FILE_ATTACHMENT" })
    };

    const upRes = await axios.post(ruploadUrl, buffer, {
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 120000,
      headers: ruploadHeaders,
      validateStatus: () => true
    });

    const mediaId = upRes.data?.media_id_str || (upRes.data?.media_id != null ? String(upRes.data.media_id) : null);
    if (upRes.status < 200 || upRes.status >= 300 || !mediaId) {
      throw new Error(`Media upload failed (${upRes.status}): ${JSON.stringify(upRes.data || "").slice(0, 160)}`);
    }

    // Step 2: Send uploaded media_id via IGDirectMediaSendMutation
    const threadFbid = await resolveThreadFbid(threadID);
    const offlineThreadingId = `${Date.now()}${Math.floor(Math.random() * 1000000).toString().padStart(6, "0")}`;

    const sendRes = await ctx.request.graphql(DOC_IDS.DIRECT_MEDIA_SEND, {
      attachment_fbid: mediaId,
      thread_id: threadFbid,
      offline_threading_id: offlineThreadingId,
      reply_to_message_id: null,
      forwarded_from_thread_id: null,
      is_forwarded_from_own_message: null
    });

    return {
      status: "ok",
      media_id: mediaId,
      type: isVideo ? "video" : "photo",
      data: sendRes?.data?.xig_direct_media_send_with_slide_messaging_response || sendRes?.data
    };
  }

  return async function sendMessage(message, threadID, callback) {
    try {
      if (!message || !threadID) {
        throw new Error("Message and threadID are required");
      }

      const csrftoken = ctx.state.cookieCsrfToken;
      const uuid = ctx.uuid || ctx.state.uuid;
      const uid = ctx.userID || ctx.userId || ctx.state.cookieUserId;
      const makeClientContext = () => `${Date.now()}${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      // Handle simple text message
      if (typeof message === "string") {
        if (ctx.mqttClient && ctx.mqttClient.connected) {
          const result = await ctx.mqttClient.sendTextMessage(threadID, message);
          if (callback) callback(null, result);
          return result;
        }

        const form = {
          _uuid: uuid,
          _uid: uid,
          _csrftoken: csrftoken,
          thread_ids: JSON.stringify([threadID.toString()]),
          client_context: makeClientContext(),
          mutation_token: makeClientContext(),
          text: message,
          action: "send_item"
        };

        const result = await ctx.request.send({
          method: "POST",
          url: "/api/v1/direct_v2/threads/broadcast/text/",
          form
        });

        if (callback) callback(null, result);
        return result;
      }

      // Handle message object
      if (typeof message === "object") {
        const { body, attachment, attachments, url, sticker_id } = message;

        // Send URL link
        if (url) {
          const form = {
            _uuid: uuid,
            _uid: uid,
            _csrftoken: csrftoken,
            thread_ids: JSON.stringify([threadID.toString()]),
            client_context: makeClientContext(),
            link_text: body || "",
            link_urls: JSON.stringify([url]),
            action: "send_item"
          };

          const result = await ctx.request.send({
            method: "POST",
            url: "/api/v1/direct_v2/threads/broadcast/link/",
            form
          });

          if (callback) callback(null, result);
          return result;
        }

        // Send sticker
        if (sticker_id) {
          const form = {
            _uuid: uuid,
            _uid: uid,
            _csrftoken: csrftoken,
            thread_ids: JSON.stringify([threadID.toString()]),
            client_context: makeClientContext(),
            sticker_id,
            action: "send_item"
          };

          const result = await ctx.request.send({
            method: "POST",
            url: "/api/v1/direct_v2/threads/broadcast/configure_sticker/",
            form
          });

          if (callback) callback(null, result);
          return result;
        }

        // Handle attachments (photos / videos)
        const allAttachments = [];
        if (attachment) allAttachments.push(attachment);
        if (Array.isArray(attachments)) allAttachments.push(...attachments);

        if (allAttachments.length > 0) {
          const results = [];

          // Send text caption first if present
          if (body) {
            const textRes = await sendMessage(String(body), threadID);
            results.push(textRes);
          }

          for (const att of allAttachments) {
            if (useWeb) {
              const webRes = await uploadAndSendWebMedia(att, threadID);
              results.push(webRes);
              continue;
            }

            // App REST fallback for mobile sessions
            const isVideo = typeof att === "string" && /\.(mp4|mov|avi|webm)$/i.test(att);
            const uploadId = Date.now().toString();
            const fileData = typeof att === "string" ? fs.readFileSync(att) : att;
            const uploadForm = new FormData();
            uploadForm.append("upload_id", uploadId);
            uploadForm.append("_uuid", uuid);
            uploadForm.append("_csrftoken", csrftoken);

            if (isVideo) {
              uploadForm.append("video", fileData, { filename: "video.mp4", contentType: "video/mp4" });
              await ctx.request.sendApp({ method: "POST", url: "/api/v1/upload/video/", headers: uploadForm.getHeaders(), data: uploadForm });
              const res = await ctx.request.sendApp({
                method: "POST",
                url: "/api/v1/direct_v2/threads/broadcast/configure_video/",
                form: { _uuid: uuid, _uid: uid, _csrftoken: csrftoken, thread_ids: JSON.stringify([String(threadID)]), client_context: makeClientContext(), upload_id: uploadId, action: "send_item" }
              });
              results.push(res);
            } else {
              uploadForm.append("image_compression", JSON.stringify({ lib_name: "jt", lib_version: "1.3.0", quality: "87" }));
              uploadForm.append("photo", fileData, { filename: "photo.jpg", contentType: "image/jpeg" });
              await ctx.request.sendApp({ method: "POST", url: "/api/v1/upload/photo/", headers: uploadForm.getHeaders(), data: uploadForm });
              const res = await ctx.request.sendApp({
                method: "POST",
                url: "/api/v1/direct_v2/threads/broadcast/configure_photo/",
                form: { _uuid: uuid, _uid: uid, _csrftoken: csrftoken, thread_ids: JSON.stringify([String(threadID)]), client_context: makeClientContext(), upload_id: uploadId, action: "send_item" }
              });
              results.push(res);
            }
          }

          if (callback) callback(null, results);
          return results;
        }

        // Just text in object { body }
        if (body) {
          return sendMessage(String(body), threadID, callback);
        }
      }

      throw new Error("Invalid message format");
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
