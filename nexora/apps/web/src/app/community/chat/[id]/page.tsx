"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout";
import { communityApi, type Channel } from "@/lib/community";
import ChatRoom from "@/components/ChatRoom";
import { Button, Card } from "@/components/ui";

export default function ChannelChatPage() {
  const { id } = useParams<{ id: string }>();
  const [channel, setChannel] = useState<Channel | null>(null);
  useEffect(() => { communityApi.channels().then((cs) => setChannel(cs.find((c) => c._id === id) ?? null)).catch(() => {}); }, [id]);
  return (
    <AppShell>
      <ChatRoom scopeType="channel" scopeId={id} title={`# ${channel?.name ?? "World chat"}`} subtitle={channel?.description ?? "Public, moderated world chat. Messages are saved for history."} />
      {channel?.rules && (
        <Card className="mt-6">
          <h2 className="font-bold">Channel rules</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700/80 dark:text-mist-200">{channel.rules}</p>
        </Card>
      )}
      <Button href="/community" variant="ghost" className="mt-4">← Back to all channels</Button>
    </AppShell>
  );
}
