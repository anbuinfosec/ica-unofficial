export type TransportMode = "auto" | "web" | "app";

export interface LoginCredentials {
  username?: string;
  password?: string;
  twofactor?: string;
  appState?: Record<string, any> | Array<Record<string, any>>;
  appStatePath?: string;
  sessionFile?: string;
  cookies?: Array<Record<string, any>>;
}

export interface LoginOptions {
  mode?: TransportMode;
  selfListen?: boolean;
  listenEvents?: boolean;
  autoMarkRead?: boolean;
  autoMarkDelivery?: boolean;
  online?: boolean;
  pollInterval?: number;
  logLevel?: string;
  userAgent?: string;
  proxy?: string;
  forceLogin?: boolean;
  autoRetry?: boolean;
}

export interface ProfileInfo {
  id: string;
  fbid: string | null;
  username: string;
  full_name: string;
  biography: string;
  followers: number;
  following: number;
  posts: number;
  is_verified: boolean;
  is_private: boolean;
  is_business: boolean;
  category: string;
  external_url: string;
  profile_pic_url: string | null;
  hd_profile_pic_url: string | null;
  profile_url: string;
  raw: Record<string, any>;
}

export interface DownloadFileResult {
  url: string;
  path: string | null;
  buffer: Buffer;
  size: number;
  contentType: string;
}

export interface MessageEvent {
  type: "message" | "event";
  threadID: string;
  messageID: string;
  body: string;
  senderID: string;
  author?: string;
  senderName?: string;
  senderUsername?: string;
  timestamp: number;
  attachments: Array<{ type: string; url?: string }>;
  isGroup: boolean;
  threadName: string;
  messageType: string;
  mentions: string[];
  messageReply?: {
    messageID: string;
    senderID: string;
    body: string;
    timestamp: number;
  };
  logMessageType?: string;
  logMessageBody?: string;
  logMessageData?: Record<string, any>;
  participantIDs?: string[];
  _raw?: Record<string, any>;
  _thread?: Record<string, any> | null;
}

export interface IcaApi {
  setOptions(options: LoginOptions): void;
  getAppState(): Record<string, any>;
  getCurrentUserID(): string;
  getMode(): TransportMode;
  setMode(mode: TransportMode): TransportMode;
  graphql(queryDef: any, variables?: Record<string, any>, opts?: Record<string, any>): Promise<any>;
  graphqlByName(operationName: string, variables?: Record<string, any>, opts?: Record<string, any>): Promise<any>;
  listGraphqlOperations(filter?: string): Array<{ name: string; docId: string; kind: string; path: string }>;
  graphqlCatalog: Record<string, { docId: string; kind: string; path: string }>;

  // Direct Messaging & MQTT
  listenMqtt(callback: (err: Error | null, event?: MessageEvent) => void): () => void;
  listen(callback: (err: Error | null, event?: MessageEvent) => void): () => void;
  getInbox(callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getThread(threadID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  sendMessage(message: string | Record<string, any>, threadID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  sendDirectMessage(threadID: string | Record<string, any>, text?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  sendReaction(threadID: string, itemID: string, emoji?: string, remove?: boolean, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  deleteThreadItem(threadID: string | { threadId: string; itemId: string }, itemID?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  markAsRead(threadID: string, itemID?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  sendTypingIndicator(threadID: string, isTyping?: boolean, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  createGroupThread(userIDs: string[], title?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  updateThreadTitle(threadID: string, title: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  setTitle(newTitle: string, threadID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  addUserToThread(userID: string, threadID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  leaveThread(threadID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;

  // Profile, Search & Discovery
  getCurrentUser(callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getProfileInfo(usernameOrId?: string, callback?: (err: Error | null, data?: ProfileInfo) => void): Promise<ProfileInfo>;
  getUserInfo(userID: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getUserInfoByUsername(username: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  searchUsers(query: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  searchHashtags(query: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  searchLocations(query: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getRankedRecipients(options?: Record<string, any>, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getPresence(callback?: (err: Error | null, data?: any) => void): Promise<any>;

  // Feeds, Stories, Highlights & Downloads
  getFeed(options?: Record<string, any>, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getUserFeed(userIdOrUsername?: string, options?: Record<string, any>, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getStoryFeed(callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getUserStory(userIdOrUsername?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getHighlightsTray(userId?: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getHighlightById(highlightId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getExploreFeed(callback?: (err: Error | null, data?: any) => void): Promise<any>;
  getMediaByUrl(urlOrShortcode: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  downloadProfilePhoto(usernameOrId: string, outputPath?: string | null, callback?: (err: Error | null, data?: DownloadFileResult & { username: string; userId: string }) => void): Promise<DownloadFileResult & { username: string; userId: string }>;
  downloadReel(urlOrShortcode: string, outputPath?: string | null, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  downloadPost(urlOrShortcode: string, outputDir?: string | null, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  downloadStory(target: string, outputDir?: string | null, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  downloadMedia(urlOrTarget: string, outputPath?: string | null, callback?: (err: Error | null, data?: any) => void): Promise<any>;

  // Social Interactions
  followUser(userId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  unfollowUser(userId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  likeMedia(mediaId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  unlikeMedia(mediaId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  saveMedia(mediaId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  unsaveMedia(mediaId: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  unblockUser(userIdOrUsername: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  commentOnMedia(mediaId: string, commentText: string, callback?: (err: Error | null, data?: any) => void): Promise<any>;
  markStorySeen(reelId: string, reelMediaId: string, takenAt?: number, callback?: (err: Error | null, data?: any) => void): Promise<any>;

  [methodName: string]: any;
}

declare function login(
  credentials: LoginCredentials,
  options?: LoginOptions,
  callback?: (err: Error | null, api?: IcaApi) => void
): Promise<IcaApi>;

declare namespace login {
  const version: string;
  const utils: Record<string, any>;
}

export = login;
