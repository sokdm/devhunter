import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A verified student kept losing their green tick in chat: only messages sent
 * during the current session (serialized straight from `createMessage`) carried
 * `verified`, while anything loaded from history or the pinned list was
 * populated without that column. The fix lives in the populate projection, so
 * this test asserts on the projection itself.
 */
const chatMessage = { find: vi.fn(), findById: vi.fn() };

vi.mock("../src/models/ChatMessage.js", () => ({ ChatMessage: chatMessage }));
vi.mock("../src/models/Channel.js", () => ({ Channel: { findOne: vi.fn() } }));
vi.mock("../src/models/Flag.js", () => ({ Flag: { create: vi.fn() } }));

const { listMessages, pinnedMessages, serializeMessage } = await import("../src/services/chatService.js");

type Builder = {
  sort: () => Builder;
  limit: () => Builder;
  populate: (path: string, select?: string) => Builder;
  lean: () => Promise<unknown>;
};

function chain(value: unknown, selections: string[]) {
  const builder: Builder = {
    sort: () => builder,
    limit: () => builder,
    populate: (_path: string, select?: string) => {
      if (select) selections.push(select);
      return builder;
    },
    lean: async () => value,
  };
  return builder;
}

const VERIFIED_AUTHOR = {
  _id: "64b7f0000000000000000011",
  username: "trex",
  displayName: "T-Rex",
  totalXp: 400,
  currentStreak: 2,
  privacy: {},
  verified: true,
  role: "student",
};

function messageDoc() {
  return {
    _id: "64b7f0000000000000000022",
    author: VERIFIED_AUTHOR,
    body: "hello world",
    createdAt: new Date("2026-12-26T10:20:00.000Z"),
    reactions: [],
    pinned: false,
    deleted: false,
  };
}

const SCOPE = { scope: "channel", channelId: "64b7f0000000000000000033" } as never;

beforeEach(() => {
  chatMessage.find.mockReset();
  chatMessage.findById.mockReset();
});

describe("chat authors keep their verification badge", () => {
  it("populates verified + role when loading message history", async () => {
    const selections: string[] = [];
    chatMessage.find.mockReturnValue(chain([messageDoc()], selections));

    const result = await listMessages(SCOPE, { limit: 20 } as never);

    expect(selections.join(" ")).toContain("verified");
    expect(selections.join(" ")).toContain("role");
    expect(result.messages[0].author.verified).toBe(true);
  });

  it("populates verified + role for pinned messages", async () => {
    const selections: string[] = [];
    chatMessage.find.mockReturnValue(chain([{ ...messageDoc(), pinned: true }], selections));

    const pinned = await pinnedMessages(SCOPE);

    expect(selections.join(" ")).toContain("verified");
    expect(pinned[0].author.verified).toBe(true);
  });

  it("serializes a verified author as verified for the client", () => {
    const payload = serializeMessage(messageDoc());
    expect(payload.author).toMatchObject({ displayName: "T-Rex", verified: true, role: "student" });
  });

  it("never reports an unverified author as verified", () => {
    const payload = serializeMessage({ ...messageDoc(), author: { ...VERIFIED_AUTHOR, verified: false } });
    expect(payload.author.verified).toBe(false);
  });
});
