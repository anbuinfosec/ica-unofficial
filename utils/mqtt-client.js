"use strict";

/**
 * Real-time Instagram MQTT-over-WebSocket client (wss://edge-chat.instagram.com/chat)
 * Handles Meta's MQTT 3.1 (MQIsdp) framing, Iris message sync (/ig_sub_iris + /ig_message_sync),
 * real-time message sending (/ig_send_message + /ig_send_message_response), keepalive, and reconnect.
 */

const EventEmitter = require("eventemitter3");
const WebSocket = require("ws");
const mqttPacket = require("mqtt-packet");
const zlib = require("zlib");
const crypto = require("crypto");

class IgMqttClient extends EventEmitter {
  constructor(ctx) {
    super();
    this.ctx = ctx;
    this.ws = null;
    this.connected = false;
    this.stopped = false;
    this.msgId = 1;
    this.seqId = 0;
    this.pingTimer = null;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.pendingSends = new Map();
    this.deviceId = ctx.state.mqttClientId || ctx.uuid || crypto.randomUUID();
  }

  nextMsgId() {
    this.msgId = (this.msgId % 65535) + 1;
    return this.msgId;
  }

  sendPacket(pkt) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error("MQTT WebSocket is not connected");
    }
    const buf = mqttPacket.generate(pkt);
    this.ws.send(buf);
  }

  connect() {
    if (this.stopped) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const cookieStr = this.ctx.state.getCookieHeader("https://www.instagram.com/");
    if (!cookieStr) {
      this.emit("error", new Error("No session cookies available for MQTT connection"));
      return;
    }

    const sid = Math.floor(Math.random() * 9e15) + 1e15;
    const ua = this.ctx.state.webUserAgent || "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const url = `wss://edge-chat.instagram.com/chat?sid=${sid}`;

    this.ws = new WebSocket(url, {
      headers: {
        Cookie: cookieStr,
        Origin: "https://www.instagram.com",
        Referer: "https://www.instagram.com/",
        "User-Agent": ua
      }
    });

    this.ws.on("open", () => {
      try {
        const username = JSON.stringify({
          u: String(this.ctx.userID),
          s: sid,
          cp: 3,
          ecp: 10,
          chat_on: this.ctx.globalOptions.online !== false,
          fg: true,
          d: this.deviceId,
          ct: "cookie_auth",
          mqtt_sid: "",
          aid: 936619743392459,
          st: [],
          pm: [],
          dc: "",
          no_auto_fg: true,
          gas: null,
          pack: [],
          a: ua
        });

        this.sendPacket({
          cmd: "connect",
          protocolId: "MQIsdp",
          protocolVersion: 3,
          clean: true,
          keepalive: 30,
          clientId: "mqttwsclient",
          username
        });
      } catch (err) {
        this.emit("error", err);
      }
    });

    this.ws.on("message", (data) => {
      try {
        this.decodeFrames(Buffer.isBuffer(data) ? data : Buffer.from(data));
      } catch (err) {
        this.emit("error", err);
      }
    });

    this.ws.on("close", (code, reason) => {
      this.connected = false;
      this.clearTimers();
      this.rejectPendingSends(new Error(`MQTT closed (${code})`));
      if (!this.stopped) {
        this.scheduleReconnect();
      }
    });

    this.ws.on("error", (err) => {
      this.emit("error", err);
    });
  }

  /**
   * Custom MQTT 3.1 frame decoder that tolerates Meta's non-zero PUBACK flag bits.
   */
  decodeFrames(buf) {
    let offset = 0;
    while (offset < buf.length) {
      const header = buf[offset++];
      const type = header >> 4;
      let mult = 1;
      let len = 0;
      let byte = 0;
      do {
        if (offset >= buf.length) return;
        byte = buf[offset++];
        len += (byte & 127) * mult;
        mult *= 128;
      } while ((byte & 128) !== 0);

      if (offset + len > buf.length) return;
      const body = buf.subarray(offset, offset + len);
      offset += len;

      if (type === 2) {
        // CONNACK
        const returnCode = body[1];
        if (returnCode === 0) {
          this.connected = true;
          this.reconnectAttempts = 0;
          this.onConnected();
        } else if (returnCode === 4 || returnCode === 5) {
          // 4 = Bad credentials, 5 = Not authorized (expired/invalidated sessionid)
          this.stopped = true;
          this.clearTimers();
          const authErr = new Error(
            `MQTT authentication failed (code ${returnCode}): Instagram session expired or invalidated. Please export fresh cookies to appstate.json.`
          );
          authErr.code = "MQTT_AUTH_FAILED";
          this.emit("error", authErr);
          this.ws?.close();
        } else {
          this.emit("error", new Error(`MQTT connection refused (code ${returnCode})`));
          this.ws?.close();
        }
      } else if (type === 3) {
        // PUBLISH
        const qos = (header >> 1) & 3;
        if (body.length < 2) continue;
        const topicLen = body.readUInt16BE(0);
        const topic = body.subarray(2, 2 + topicLen).toString("utf8");
        let pStart = 2 + topicLen;
        let packetId = null;
        if (qos > 0) {
          packetId = body.readUInt16BE(pStart);
          pStart += 2;
        }
        const rawPayload = body.subarray(pStart);
        let text;
        try {
          if (rawPayload.length >= 2 && rawPayload[0] === 0x78) {
            text = zlib.inflateSync(rawPayload).toString("utf8");
          } else {
            text = rawPayload.toString("utf8");
          }
        } catch {
          text = rawPayload.toString("utf8");
        }

        // Send PUBACK for QoS 1
        if (qos === 1 && packetId !== null) {
          try {
            this.sendPacket({ cmd: "puback", messageId: packetId });
          } catch {}
        }

        this.handlePublish(topic, text, rawPayload);
      } else if (type === 13) {
        // PINGRESP - connection healthy
      }
    }
  }

  onConnected() {
    // Subscribe to Instagram Direct MQTT topics
    this.sendPacket({
      cmd: "subscribe",
      messageId: this.nextMsgId(),
      subscriptions: [
        { topic: "/ig_message_sync", qos: 0 },
        { topic: "/ig_send_message_response", qos: 0 },
        { topic: "/ig_realtime_sub", qos: 0 },
        { topic: "/ig_sub_iris_response", qos: 0 },
        { topic: "/ls_resp", qos: 0 }
      ]
    });

    // Subscribe to Iris message sync
    setTimeout(() => {
      if (!this.connected || this.stopped) return;
      try {
        this.sendPacket({
          cmd: "publish",
          topic: "/ig_sub_iris",
          qos: 1,
          messageId: this.nextMsgId(),
          payload: Buffer.from(JSON.stringify({
            seq_id: this.seqId || 0,
            snapshot_at_ms: Date.now(),
            snapshot_app_version: "web",
            subscription_type: "message"
          }))
        });
      } catch (err) {
        this.emit("error", err);
      }
    }, 200);

    // Keepalive PINGREQ every 25s
    this.clearTimers();
    this.pingTimer = setInterval(() => {
      if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.sendPacket({ cmd: "pingreq" });
        } catch {}
      }
    }, 25000);

    this.emit("connected");
  }

  handlePublish(topic, text) {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      return;
    }

    if (topic === "/ig_sub_iris_response") {
      if (parsed && typeof parsed.latest_seq_id === "number") {
        this.seqId = parsed.latest_seq_id;
      }
      this.emit("iris_ready", parsed);
      return;
    }

    if (topic === "/ig_send_message_response") {
      const clientContext = parsed?.payload?.client_context || parsed?.client_context;
      if (clientContext && this.pendingSends.has(clientContext)) {
        const pending = this.pendingSends.get(clientContext);
        this.pendingSends.delete(clientContext);
        clearTimeout(pending.timer);
        if (parsed.status === "ok" || parsed.status_code === "200" || parsed.status_code === 200) {
          pending.resolve(parsed);
        } else {
          pending.reject(new Error(parsed.message || `Send failed (${parsed.status_code || "unknown"})`));
        }
      }
      this.emit("send_response", parsed);
      return;
    }

    if (topic === "/ig_message_sync") {
      const events = Array.isArray(parsed) ? parsed : [parsed];
      for (const evt of events) {
        if (evt && typeof evt.seq_id === "number" && evt.seq_id > this.seqId) {
          this.seqId = evt.seq_id;
        }
        this.emit("message_sync", evt);
      }
      return;
    }

    this.emit("raw_publish", { topic, data: parsed });
  }

  /**
   * Publish an arbitrary /ig_send_message action and await /ig_send_message_response (if client_context used).
   */
  sendDirectAction(payload, waitForAck = true, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error("MQTT client is not connected"));
      }

      const clientContext = payload.client_context || `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
      const body = { ...payload, client_context: clientContext };

      if (!waitForAck) {
        try {
          this.sendPacket({
            cmd: "publish",
            topic: "/ig_send_message",
            qos: 1,
            messageId: this.nextMsgId(),
            payload: Buffer.from(JSON.stringify(body))
          });
          return resolve({ status: "ok", client_context: clientContext });
        } catch (err) {
          return reject(err);
        }
      }

      const timer = setTimeout(() => {
        if (this.pendingSends.has(clientContext)) {
          this.pendingSends.delete(clientContext);
          reject(new Error(`MQTT ${payload.action || "action"} timed out waiting for confirmation`));
        }
      }, timeoutMs);

      this.pendingSends.set(clientContext, { resolve, reject, timer });

      try {
        this.sendPacket({
          cmd: "publish",
          topic: "/ig_send_message",
          qos: 1,
          messageId: this.nextMsgId(),
          payload: Buffer.from(JSON.stringify(body))
        });
      } catch (err) {
        clearTimeout(timer);
        this.pendingSends.delete(clientContext);
        reject(err);
      }
    });
  }

  /**
   * Send a text message in real-time over MQTT (/ig_send_message).
   */
  sendTextMessage(threadID, text, timeoutMs = 10000) {
    const clientContext = `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
    return this.sendDirectAction({
      action: "send_item",
      client_context: clientContext,
      item_type: "text",
      mutation_token: clientContext,
      text: String(text),
      thread_id: String(threadID)
    }, true, timeoutMs);
  }

  /**
   * React to a DM message with an emoji over MQTT.
   */
  sendReaction(threadID, itemID, emoji = "❤️", remove = false, timeoutMs = 10000) {
    const clientContext = `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
    return this.sendDirectAction({
      action: "send_item",
      client_context: clientContext,
      item_type: "reaction",
      mutation_token: clientContext,
      node_type: "item",
      item_id: String(itemID),
      reaction_type: "like",
      reaction_status: remove ? "deleted" : "created",
      emoji: String(emoji),
      thread_id: String(threadID)
    }, true, timeoutMs);
  }

  /**
   * Unsend/delete a DM message over MQTT.
   */
  unsendMessage(threadID, itemID, timeoutMs = 10000) {
    return this.sendDirectAction({
      action: "delete_item",
      item_id: String(itemID),
      thread_id: String(threadID)
    }, false, timeoutMs);
  }

  /**
   * Mark a DM item as seen over MQTT.
   */
  markSeen(threadID, itemID) {
    return this.sendDirectAction({
      action: "mark_seen",
      item_id: String(itemID),
      thread_id: String(threadID)
    }, false);
  }

  /**
   * Send typing indicator over MQTT.
   */
  sendTyping(threadID, isTyping = true) {
    return this.sendDirectAction({
      action: "indicate_activity",
      activity_status: isTyping ? "1" : "0",
      thread_id: String(threadID)
    }, false);
  }

  rejectPendingSends(err) {
    for (const [key, pending] of this.pendingSends.entries()) {
      clearTimeout(pending.timer);
      pending.reject(err);
    }
    this.pendingSends.clear();
  }

  clearTimers() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  scheduleReconnect() {
    if (this.stopped) return;
    this.reconnectAttempts++;
    const delay = Math.min(2000 * Math.pow(2, Math.min(this.reconnectAttempts - 1, 5)), 60000);
    this.reconnectTimer = setTimeout(() => {
      if (!this.stopped) this.connect();
    }, delay);
  }

  stop() {
    this.stopped = true;
    this.connected = false;
    this.clearTimers();
    this.rejectPendingSends(new Error("MQTT client stopped"));
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}

module.exports = IgMqttClient;
