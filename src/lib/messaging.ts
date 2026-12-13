const e = process.env;
export function live(channel: string) {
  return Boolean(
    channel === "SMS"
      ? e.AFRICASTALKING_API_KEY &&
          e.AFRICASTALKING_USERNAME &&
          e.AFRICASTALKING_SENDER_ID
      : e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID,
  );
}
export async function deliver(channel: string, phone: string, message: string) {
  if (!live(channel)) return "Sandbox Preview";
  const to = phone.replace(/^0/, "254").replace(/^\+/, "");
  try {
    const signal = AbortSignal.timeout(10000);
    if (channel === "SMS") {
      const response = await fetch(
        "https://api.africastalking.com/version1/messaging",
        {
          method: "POST",
          signal,
          headers: {
            apiKey: e.AFRICASTALKING_API_KEY!,
            Accept: "application/json",
          },
          body: new URLSearchParams({
            username: e.AFRICASTALKING_USERNAME!,
            from: e.AFRICASTALKING_SENDER_ID!,
            to: "+" + to,
            message,
          }),
        },
      );
      const recipient = (await response.json()).SMSMessageData?.Recipients?.[0];
      return response.ok && recipient?.status === "Success" ? "Sent" : "Failed";
    }
    const response = await fetch(
      `https://graph.facebook.com/${e.WHATSAPP_GRAPH_VERSION || "v24.0"}/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        signal,
        headers: {
          Authorization: "Bearer " + e.WHATSAPP_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: message },
        }),
      },
    );
    return response.ok && (await response.json()).messages?.[0]?.id
      ? "Sent"
      : "Failed";
  } catch {
    return "Failed";
  }
}
