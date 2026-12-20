// Tap In AI Agent pricing — $1.99/month, one AI agent included.
import React, { useEffect, useState } from "react";
export default function AiAgentPricing({ apiBase = "", token = "" }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch(`${apiBase}/api/ai-agent/entitlement`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.json()).then(setData).catch(() => setData(null));
  }, [apiBase, token]);
  return (
    <section style={{ background: "#18181b", color: "#fff", padding: 20, borderRadius: 12 }}>
      <h2>AI Agent — $1.99/month</h2>
      <p>One AI agent included. Pick Amber or Christina and chat with her right inside Tap In.</p>
      {data?.entitled
        ? <p>Your AI agent is active.</p>
        : data?.pricing?.checkoutUrl
          ? <a href={data.pricing.checkoutUrl}>Subscribe — $1.99/month</a>
          : <p>Subscription checkout coming soon — no charge until checkout is live.</p>}
    </section>
  );
}
