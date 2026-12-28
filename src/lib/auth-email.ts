import "server-only";
import { after } from "next/server";

function getConfig() {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_FROM_EMAIL;
  const senderName = process.env.EMAIL_FROM_NAME;

  if (!apiKey || !senderEmail || !senderName) {
    throw new Error(
      "Configure BREVO_API_KEY, EMAIL_FROM_EMAIL, and EMAIL_FROM_NAME for authentication email."
    );
  }

  return { apiKey, senderEmail, senderName };
}

export interface AuthEmail {
  to: string;
  subject: string;
  text: string;
}

export function sendAuthEmailAfterResponse(email: AuthEmail) {
  const config = getConfig();

  after(async () => {
    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "api-key": config.apiKey,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender: { email: config.senderEmail, name: config.senderName },
          to: [{ email: email.to }],
          subject: email.subject,
          textContent: email.text,
        }),
      });

      if (!response.ok) {
        throw new Error(`Brevo returned HTTP ${response.status}.`);
      }
    } catch (error) {
      console.error(
        "Authentication email delivery failed.",
        error instanceof Error ? error.message : "Unknown email delivery error."
      );
    }
  });
}
