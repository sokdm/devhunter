import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The red badges on Community and group chats are derived from `ChatRead`, so
 * they cannot drift from the messages. Only rooms with unread messages appear,
 * and a student's own messages never count as unread.
 */
const channel = { find: vi.fn() };
const group = { find: vi.fn() };
const member = { find: vi.fn() };
const read = { find: vi.fn(), findOneAndUpdate: vi.fn() };
const message = { countDocuments: vi.fn(), findOne: vi.fn() };

vi.mock("../src/models/Channel.js", () => ({ Channel: channel }));
vi.mock("../src/models/Group.js", () => ({ Group: group, GroupMember: member }));
vi.mock("../src/models/ChatRead.js", () => ({ ChatRead: read }));
vi.mock("../src/models/ChatMessage.js", () => ({ ChatMessage: message }));

const { unreadSummary, markRoomRead } = await import("../src/services/unreadService.js");

function chain(value: unknown) {
  const builder = {
    sort: () => builder,
    limit: () => builder,
    select: () => builder,
    lean: async () => value,
  };
  return builder;
}

beforeEach(() => {
  channel.find.mockReset();
  group.find.mockReset();
  member.find.mockReset();
  read.find.mockReset();
  read.findOneAndUpdate.mockReset();
  message.countDocuments.mockReset();
  message.findOne.mockReset();
});

describe("unread summary", () => {
  it("returns only rooms with unread messages, and a total", async () => {
    member.find.mockReturnValue(chain([]));
    channel.find.mockReturnValue(chain([{ _id: "channel-1", name: "GLOBAL NEXORA" }]));
    read.find.mockReturnValue({ lean: async () => [] });
    message.countDocuments.mockResolvedValueOnce(3).mockResolvedValueOnce(0);
    message.findOne.mockReturnValue({ sort: () => ({ select: () => ({ lean: async () => ({ createdAt: new Date("2026-12-26T09:00:00Z") }) }) }) });

    const result = await unreadSummary("user-1");
    expect(result.total).toBe(3);
    expect(result.rooms).toHaveLength(1);
    expect(result.rooms[0]).toMatchObject({ scopeType: "channel", name: "GLOBAL NEXORA", unread: 3 });
  });

  it("never counts the student's own messages", async () => {
    member.find.mockReturnValue(chain([]));
    channel.find.mockReturnValue(chain([{ _id: "channel-1", name: "GLOBAL NEXORA" }]));
    read.find.mockReturnValue({ lean: async () => [] });
    message.countDocuments.mockResolvedValue(0);
    message.findOne.mockReturnValue({ sort: () => ({ select: () => ({ lean: async () => ({}) }) }) });

    await unreadSummary("user-1");
    expect(message.countDocuments).toHaveBeenCalledWith(expect.objectContaining({ author: { $ne: "user-1" }, deleted: { $ne: true } }));
  });

  it("includes groups the student has joined", async () => {
    member.find.mockReturnValue(chain([{ group: "group-1" }]));
    channel.find.mockReturnValue(chain([]));
    group.find.mockReturnValue(chain([{ _id: "group-1", name: "Physics Squad" }]));
    read.find.mockReturnValue({ lean: async () => [{ scopeType: "group", scope: "group-1", lastReadAt: new Date("2026-12-26T08:00:00Z") }] });
    message.countDocuments.mockResolvedValue(2);
    message.findOne.mockReturnValue({ sort: () => ({ select: () => ({ lean: async () => ({}) }) }) });

    const result = await unreadSummary("user-1");
    expect(result.rooms[0]).toMatchObject({ scopeType: "group", name: "Physics Squad", unread: 2 });
    // A read watermark narrows the count to newer messages only.
    expect(message.countDocuments).toHaveBeenCalledWith(expect.objectContaining({ createdAt: { $gt: new Date("2026-12-26T08:00:00Z") } }));
  });
});

describe("marking a room read", () => {
  it("records the watermark for the current user and room", async () => {
    read.findOneAndUpdate.mockReturnValue({ lean: async () => ({ lastReadAt: new Date("2026-12-26T10:00:00Z") }) });
    const result = await markRoomRead("user-1", "channel", "channel-1");
    expect(result.lastReadAt.toISOString()).toBe("2026-12-26T10:00:00.000Z");
    expect(read.findOneAndUpdate).toHaveBeenCalledWith(
      { user: "user-1", scopeType: "channel", scope: "channel-1" },
      { $set: { lastReadAt: expect.any(Date) } },
      expect.objectContaining({ upsert: true }),
    );
  });
});
