"use client";
import { useState } from "react";
import { StaticPage } from "@/components/StaticPage";
import { Button, Card, Input, Label, Select, TextArea } from "@/components/ui";
export default function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <StaticPage eyebrow="Contact" title="Talk to the Nexora team" intro="Questions, feedback or partnership enquiries — we read everything.">
      <Card>
        {sent ? <p className="font-semibold text-emerald-600">Thank you — your message has been noted locally. A real contact inbox ships with the notifications release.</p> : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
            <div><Label htmlFor="name">Name</Label><Input id="name" required /></div>
            <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required /></div>
            <div><Label htmlFor="topic">Topic</Label><Select id="topic" defaultValue="General"><option>General</option><option>Account help</option><option>Competition enquiry</option><option>Partnership</option><option>Safety report</option></Select></div>
            <div><Label htmlFor="msg">Message</Label><TextArea id="msg" rows={5} required /></div>
            <Button type="submit">Send message</Button>
          </form>
        )}
      </Card>
    </StaticPage>
  );
}
