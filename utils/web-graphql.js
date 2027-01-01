"use strict";

/**
 * Instagram Web GraphQL & Token Bootstrap Engine
 * Works with browser session cookies (appstate.json) alongside App REST API (i.instagram.com).
 * All doc_ids verified live against www.instagram.com.
 */

const axios = require("axios");
const GRAPHQL_CATALOG = require("./graphql-catalog.json");

const DOC_IDS = {
  DIRECT_INBOX: {
    friendly: "PolarisDirectInboxQuery",
    docId: "30563328429957804",
    path: "/api/graphql"
  },
  DIRECT_INBOX_TRAY: {
    friendly: "IGDInboxTrayQuery",
    docId: "29891721373758621",
    path: "/api/graphql"
  },
  VIEWER_SETTINGS: {
    friendly: "PolarisViewerSettingsQuery",
    docId: "29440269728902299",
    path: "/api/graphql"
  },
  PROFILE_CONTENT: {
    friendly: "PolarisProfilePageContentQuery",
    docId: "29442174885450179",
    path: "/api/graphql"
  },
  PROFILE_POSTS: {
    friendly: "PolarisProfilePostsQuery",
    docId: "40778511785128035",
    path: "/api/graphql"
  },
  PROFILE_HIGHLIGHTS: {
    friendly: "PolarisProfileStoryHighlightsTrayContentQuery",
    docId: "29801247896135976",
    path: "/api/graphql"
  },
  STORIES_TRAY: {
    friendly: "PolarisStoriesV3TrayContainerQuery",
    docId: "29465116139805364",
    path: "/api/graphql"
  },
  FEED_TIMELINE: {
    friendly: "PolarisFeedTimelineRootV2Query",
    docId: "28928113773532628",
    path: "/graphql/query"
  },
  SEARCH_TOP: {
    friendly: "PolarisSearchBoxRefetchableQuery",
    docId: "27706427925724183",
    path: "/api/graphql"
  },
  RANKED_RECIPIENTS: {
    friendly: "IGDOmniPickerNullStateListQuery",
    docId: "27657376130569675",
    path: "/api/graphql"
  },
  PRESENCE_SETUP: {
    friendly: "IGPresenceUnifiedSetupQuery",
    docId: "28134060952867396",
    path: "/api/graphql"
  },
  STORIES_REEL_MEDIA: {
    friendly: "PolarisStoriesV3ReelPageStandaloneQuery",
    docId: "29794010376906065",
    path: "/api/graphql"
  },
  STORY_SEEN: {
    friendly: "PolarisStoriesV3SeenMutation",
    docId: "26234228992942885",
    path: "/api/graphql"
  },
  THREAD_DETAIL: {
    friendly: "IGDThreadDetailQuery",
    docId: "29373939912287140",
    path: "/api/graphql"
  },
  FOLLOW_USER: {
    friendly: "usePolarisFollowMutation",
    docId: "26508036048874888",
    path: "/api/graphql"
  },
  UNFOLLOW_USER: {
    friendly: "usePolarisUnfollowMutation",
    docId: "27789106940691111",
    path: "/api/graphql"
  },
  UNBLOCK_USER: {
    friendly: "usePolarisUnblockMutation",
    docId: "29710869278598411",
    path: "/api/graphql"
  },
  LIKE_POST: {
    friendly: "usePolarisLikeMediaXIGLikeMutation",
    docId: "29239450962377927",
    path: "/api/graphql"
  },
  UNLIKE_POST: {
    friendly: "usePolarisLikeMediaXIGUnlikeMutation",
    docId: "29985658267787028",
    path: "/api/graphql"
  },
  SAVE_POST: {
    friendly: "usePolarisSaveMediaSaveMutation",
    docId: "27365486596441074",
    path: "/api/graphql"
  },
  UNSAVE_POST: {
    friendly: "usePolarisSaveMediaUnsaveMutation",
    docId: "27371251859134880",
    path: "/api/graphql"
  },
  COMMENT_CREATE: {
    friendly: "usePolarisCommentCreateMutation",
    docId: "39617891021192323",
    path: "/api/graphql"
  },
  COMMENT_DELETE: {
    friendly: "PolarisCommentActionsDeleteMutation",
    docId: "28973546118903529",
    path: "/api/graphql"
  },
  COMMENT_LIKE: {
    friendly: "PolarisCommentActionsLikeMutation",
    docId: "27184292767848867",
    path: "/api/graphql"
  },
  COMMENT_UNLIKE: {
    friendly: "PolarisCommentActionsUnlikeMutation",
    docId: "27318337671093716",
    path: "/api/graphql"
  },
  DIRECT_TEXT_SEND: {
    friendly: "IGDirectTextSendMutation",
    docId: "28737274835943013",
    path: "/api/graphql"
  },
  DIRECT_MEDIA_SEND: {
    friendly: "IGDirectMediaSendMutation",
    docId: "28887524104237595",
    path: "/api/graphql"
  },
  DIRECT_EDIT_MESSAGE: {
    friendly: "IGDirectEditMessageMutation",
    docId: "28951492551202915",
    path: "/api/graphql"
  },
  DIRECT_REACTION_SEND: {
    friendly: "IGDirectReactionSendMutation",
    docId: "28788023287533800",
    path: "/api/graphql"
  },
  DIRECT_MARK_READ: {
    friendly: "useIGDMarkThreadAsReadMutation",
    docId: "27399783383056109",
    path: "/api/graphql"
  },
  DIRECT_MUTE_TOGGLE: {
    friendly: "IGDInboxInfoMuteToggleOffMsysMutation",
    docId: "26360506043651125",
    path: "/api/graphql"
  },
  REEL_SEEN: {
    friendly: "PolarisAPIReelSeenMutation",
    docId: "36133297086317984",
    path: "/api/graphql"
  }
};

function getCatalogOperation(name) {
  const entry = GRAPHQL_CATALOG[name];
  if (!entry) return null;
  return { friendly: name, docId: entry.docId, kind: entry.kind, path: entry.path || "/api/graphql" };
}

function listCatalogOperations(filter = "") {
  const q = String(filter || "").toLowerCase();
  return Object.entries(GRAPHQL_CATALOG)
    .filter(([name]) => !q || name.toLowerCase().includes(q))
    .map(([name, info]) => ({ name, ...info }));
}

async function executeGraphqlByName(state, operationName, variables = {}, opts = {}) {
  const op = getCatalogOperation(operationName);
  if (!op) {
    throw new Error(`Unknown Instagram GraphQL operation: ${operationName}. Use api.listGraphqlOperations() to browse all ${Object.keys(GRAPHQL_CATALOG).length} operations.`);
  }
  return executeGraphql(state, op, variables, opts);
}

function decodeJsonUnicode(str) {
  if (!str) return "";
  try {
    return JSON.parse(`"${str.replace(/"/g, '\\"')}"`);
  } catch {
    return str;
  }
}

/**
 * Bootstrap fb_dtsg, lsd, fbid, mqttClientId, username, full_name from www.instagram.com/direct/inbox/
 * Cached on state for 25 minutes (or force refresh).
 */
async function ensureWebTokens(state, force = false) {
  const now = Date.now();
  if (!force && state.fbDtsg && state.lsd && state.webTokensLoadedAt && (now - state.webTokensLoadedAt < 25 * 60 * 1000)) {
    return {
      fbDtsg: state.fbDtsg,
      lsd: state.lsd,
      fbid: state.fbid,
      mqttClientId: state.mqttClientId,
      username: state.webUsername,
      fullName: state.webFullName
    };
  }

  const cookieStr = state.getCookieHeader("https://www.instagram.com/");
  const ua = state.webUserAgent || "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  const res = await axios.get("https://www.instagram.com/direct/inbox/", {
    headers: {
      "User-Agent": ua,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Cookie": cookieStr
    },
    maxRedirects: 0,
    timeout: 20000,
    validateStatus: () => true
  });

  if (res.status >= 300 && res.status < 400) {
    const setCookies = res.headers?.["set-cookie"] || [];
    const clearedSession = setCookies.some(c => /^sessionid=;/i.test(c) || /^sessionid=""/i.test(c));
    if (clearedSession || (res.headers?.location || "").includes("/accounts/login")) {
      throw new Error("Instagram session expired or invalidated. Please export fresh cookies to appstate.json.");
    }
    throw new Error(`Instagram redirected (${res.status}) to ${res.headers?.location || "unknown"} — session may need refresh.`);
  }

  const html = String(res.data || "");
  const dtsgMatch = html.match(/"DTSGInitialData"[^}]*"token":"([^"]+)"/) || html.match(/"token":"(NA[a-zA-Z0-9_:-]+)"/);
  const lsdMatch = html.match(/"LSD"[^}]*"token":"([^"]+)"/);
  const fbidMatch = html.match(/"fbid":"(\d{10,})"/);
  const mqttClientMatch = html.match(/"IGDMqttWebDeviceID"[^}]*"clientId":"([^"]+)"/);
  const usernameMatch = html.match(/"username":"([^"]+)"/);
  const fullNameMatch = html.match(/"full_name":"([^"]*)"/);

  if (dtsgMatch) state.fbDtsg = dtsgMatch[1];
  if (lsdMatch) state.lsd = lsdMatch[1];
  if (fbidMatch) state.fbid = fbidMatch[1];
  if (mqttClientMatch) state.mqttClientId = mqttClientMatch[1];
  if (usernameMatch) state.webUsername = decodeJsonUnicode(usernameMatch[1]);
  if (fullNameMatch) state.webFullName = decodeJsonUnicode(fullNameMatch[1]);
  state.webTokensLoadedAt = now;

  // Store any updated cookies returned by Instagram
  const setCookie = res.headers?.["set-cookie"];
  if (Array.isArray(setCookie)) {
    for (const c of setCookie) {
      try {
        state.cookieJar.setCookieSync(c, "https://www.instagram.com/", { ignoreError: true });
      } catch {}
    }
  }

  return {
    fbDtsg: state.fbDtsg || "",
    lsd: state.lsd || "",
    fbid: state.fbid || "",
    mqttClientId: state.mqttClientId || state.uuid,
    username: state.webUsername || null,
    fullName: state.webFullName || null
  };
}

/**
 * Execute an Instagram Web GraphQL query (POST /api/graphql or /graphql/query)
 */
async function executeGraphql(state, queryDef, variables = {}, opts = {}) {
  const tokens = await ensureWebTokens(state, Boolean(opts.forceRefresh));
  const cookieStr = state.getCookieHeader("https://www.instagram.com/");
  const csrf = state.cookieCsrfToken;
  const ua = state.webUserAgent || "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  const friendly = typeof queryDef === "string" ? queryDef : queryDef.friendly;
  const docId = typeof queryDef === "string" ? opts.docId : queryDef.docId;
  const apiPath = (typeof queryDef === "object" && queryDef.path) || opts.path || "/api/graphql";

  const form = new URLSearchParams({
    av: tokens.fbid || "0",
    __d: "www",
    __user: "0",
    __a: "1",
    __req: "1",
    fb_dtsg: tokens.fbDtsg || "",
    lsd: tokens.lsd || "",
    fb_api_caller_class: "RelayModern",
    fb_api_req_friendly_name: friendly,
    variables: JSON.stringify(variables),
    server_timestamps: "true",
    doc_id: String(docId)
  });

  const headers = {
    "User-Agent": ua,
    "Accept": "*/*",
    "Accept-Language": (state.language || "en_US").replace("_", "-") + ",en;q=0.9",
    "Content-Type": "application/x-www-form-urlencoded",
    "X-IG-App-ID": "936619743392459",
    "X-ASBD-ID": "129477",
    "X-CSRFToken": csrf && csrf !== "missing" ? csrf : "",
    "X-FB-LSD": tokens.lsd || "",
    "X-FB-Friendly-Name": friendly,
    "X-IG-WWW-Claim": state.igWWWClaim || "0",
    "X-Requested-With": "XMLHttpRequest",
    "Origin": "https://www.instagram.com",
    "Referer": opts.referer || "https://www.instagram.com/direct/inbox/",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-origin",
    "Cookie": cookieStr
  };

  const res = await axios.post(`https://www.instagram.com${apiPath}`, form.toString(), {
    headers,
    timeout: opts.timeout || 25000,
    validateStatus: () => true
  });

  if (res.headers?.["x-ig-set-www-claim"]) {
    state.igWWWClaim = res.headers["x-ig-set-www-claim"];
  }

  if (res.status < 200 || res.status >= 300 || !res.data || typeof res.data !== "object") {
    const err = new Error(`Instagram Web GraphQL ${friendly} failed with status ${res.status}`);
    err.status = res.status;
    err.data = res.data;
    throw err;
  }

  if (res.data.errors && res.data.errors.length > 0 && !res.data.data) {
    const err = new Error(res.data.errors[0].message || `GraphQL error in ${friendly}`);
    err.errors = res.data.errors;
    throw err;
  }

  return res.data;
}

/**
 * Normalize PolarisDirectInboxQuery (SlideMailbox) into the classic Direct v2 inbox shape
 * so existing bots and callers work identically across App and Web modes.
 */
function normalizeSlideMailboxToInbox(mailbox) {
  if (!mailbox) {
    return { inbox: { threads: [], has_older: false }, seq_id: 0, status: "ok" };
  }

  const edges =
    mailbox.threads_by_system_folder_and_ig_inbox_folder?.edges ||
    mailbox.threads_by_folder?.edges ||
    [];

  const threads = edges.map(edge => {
    const rawNode = edge?.node || edge || {};
    const node = rawNode.as_ig_direct_thread || rawNode;
    const usersSource = node.users || node.usersWithoutViewer || node.participants || [];
    const rawUsers = Array.isArray(usersSource)
      ? usersSource
      : Array.isArray(usersSource?.edges)
        ? usersSource.edges.map(e => e?.node || e)
        : Array.isArray(usersSource?.nodes)
          ? usersSource.nodes
          : [];
    const users = rawUsers.map(u => ({
      pk: String(u?.pk || u?.id || u?.igid || u?.interop_messaging_user_fbid || ""),
      username: u?.username || "",
      full_name: u?.full_name || u?.name || u?.username || "",
      profile_pic_url: u?.profile_pic_url || ""
    }));
    const itemsSource = node.items || node.slide_messages?.edges || node.messages?.edges || [];
    const rawItems = Array.isArray(itemsSource)
      ? itemsSource.map(e => e?.node || e)
      : [];
    const items = rawItems.map(it => ({
      item_id: String(it?.item_id || it?.id || ""),
      user_id: String(it?.user_id || it?.sender_id || ""),
      timestamp: it?.timestamp || it?.timestamp_ms || 0,
      item_type: it?.item_type || "text",
      text: it?.text || it?.message_text || ""
    }));
    const threadKeyFbid = node.thread_key?.thread_fbid || node.thread_fbid || node.id || "";
    return {
      thread_id: String(node.thread_id || node.id || ""),
      thread_v2_id: String(threadKeyFbid),
      thread_fbid: String(threadKeyFbid),
      thread_title: node.thread_title || node.title || "",
      is_group: Boolean(node.is_group),
      thread_type: node.is_group ? "group" : "private",
      users,
      admin_user_ids: Array.isArray(node.admin_user_ids) ? node.admin_user_ids : [],
      items,
      _raw: node
    };
  });

  const pageInfo =
    mailbox.threads_by_system_folder_and_ig_inbox_folder?.page_info ||
    mailbox.threads_by_folder?.page_info ||
    {};

  return {
    inbox: {
      threads,
      has_older: Boolean(pageInfo.has_next_page),
      oldest_cursor: pageInfo.end_cursor || null
    },
    seq_id: Number(mailbox.iris_inactive_subscription_uq_seq_id || 0),
    mailbox_id: mailbox.id || null,
    pinned_threads: mailbox.pinned_threads_v2 || [],
    status: "ok",
    _raw: mailbox
  };
}

module.exports = {
  DOC_IDS,
  GRAPHQL_CATALOG,
  getCatalogOperation,
  listCatalogOperations,
  ensureWebTokens,
  executeGraphql,
  executeGraphqlByName,
  normalizeSlideMailboxToInbox,
  decodeJsonUnicode
};
