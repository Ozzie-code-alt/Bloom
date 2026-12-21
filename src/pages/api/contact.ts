import type { APIRoute } from "astro";
import { Resend } from "resend";

export const prerender = false;

// Env — required (see .env.example); the API answers clearly when missing.
const RESEND_API_KEY = import.meta.env.RESEND_API_KEY as string | undefined;
const CONTACT_EMAIL = import.meta.env.CONTACT_EMAIL as string | undefined;
// Sender: static display name + address (env-overridable for local testing
// before the domain verifies; production uses the verified-domain default,
// since Vercel doesn't set FROM_EMAIL). Replies go to the visitor via
// replyTo, so the address doesn't need to be a real mailbox.
const FROM_NAME = "Bloom Website";
const FROM_ADDRESS =
	(import.meta.env.FROM_EMAIL as string | undefined) ?? "hello@bloomconsultinggrp.com";
const FROM_EMAIL = `${FROM_NAME} <${FROM_ADDRESS}>`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Spam protection ───────────────────────────────────────────────────────
// No third-party widget: two invisible honeypots + a time-trap + per-IP
// rate limiting. (Turnstile can be re-added later if spam ever demands it.)

// Per-IP rate limit: 5 submissions per 10 minutes, kept in memory (per
// serverless instance). Generous on purpose — it trips on floods, not
// humans; different visitors have different IPs and never block each other.
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
	const now = Date.now();
	const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
	recent.push(now);
	hits.set(ip, recent);
	// Prune stale entries so the map can't grow without bound.
	if (hits.size > 5000) {
		for (const [key, times] of hits) {
			if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
		}
	}
	return recent.length > RATE_LIMIT;
}

// Vercel puts the caller's IP in x-forwarded-for (comma-separated list,
// client first).
function clientIp(request: Request): string {
	return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

function json(data: Record<string, unknown>, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

export const POST: APIRoute = async ({ request }) => {
	// Cheapest check first: cap floods from a single source.
	if (isRateLimited(clientIp(request))) {
		return json(
			{ ok: false, error: "Too many submissions. Please wait a few minutes and try again." },
			429
		);
	}

	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ ok: false, error: "Invalid request." }, 400);
	}

	const str = (v: unknown) => (typeof v === "string" ? v : "");
	const name = str(body.name).trim();
	const email = str(body.email).trim();
	const message = str(body.message).trim();
	// Two differently-named honeypots — some bots skip fields literally
	// called "honeypot".
	const honeypotA = str(body._honeypot);
	const honeypotB = str(body._website);

	// Honeypots: real users never see or fill these fields. If one is filled,
	// the submitter is a bot — pretend success so it learns nothing.
	if (honeypotA !== "" || honeypotB !== "") return json({ ok: true });

	// Time-trap: humans take at least a few seconds to fill in the form.
	// The page stamps _ts when it renders; anything faster is a script.
	const ts = Number(body._ts);
	if (!Number.isFinite(ts) || Date.now() - ts < 3000) return json({ ok: true });

	// Validate
	if (
		!name ||
		name.length > 100 ||
		!email ||
		!EMAIL_RE.test(email) ||
		email.length > 200 ||
		!message ||
		message.length > 5000
	) {
		return json({ ok: false, error: "Please check your details and try again." }, 400);
	}

	// Deliver via Resend
	if (!RESEND_API_KEY || !CONTACT_EMAIL) {
		console.error("Email service not configured: set RESEND_API_KEY and CONTACT_EMAIL in .env");
		return json(
			{ ok: false, error: "Email service is not configured yet. Please try again later." },
			500
		);
	}

	const resend = new Resend(RESEND_API_KEY);
	const { error } = await resend.emails.send({
		from: FROM_EMAIL,
		to: CONTACT_EMAIL,
		replyTo: email,
		subject: `Bloom website enquiry — ${name}`,
		text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
	});

	if (error) {
		console.error("Resend delivery failed:", error);
		return json({ ok: false, error: "Message could not be sent. Please try again." }, 500);
	}

	// Confirmation copy to the visitor. The enquiry is already delivered, so a
	// failed confirmation must never fail the form — log it and move on.
	sendConfirmation(resend, name, email, message).catch((err) =>
		console.error("Confirmation delivery failed:", err)
	);

	return json({ ok: true });
};

// "We got your message" copy sent to the visitor, echoing what they submitted
// so they have a record of it. Replies to it route to CONTACT_EMAIL via
// replyTo. Failures are logged by the caller, never surfaced to the form.
async function sendConfirmation(resend: Resend, name: string, email: string, message: string) {
	const { error } = await resend.emails.send({
		from: FROM_EMAIL,
		to: email,
		replyTo: CONTACT_EMAIL,
		subject: "Thanks for reaching out — we've got your message",
		text:
			`Hi ${name},\n\n` +
			`Thanks for getting in touch with Bloom. We've received your message ` +
			`and will get back to you at this address as soon as we can.\n\n` +
			`Here's what you sent us:\n\n` +
			`---\n${message}\n---\n\n` +
			`Talk soon,\n` +
			`The Bloom team\n\n` +
			`(You're receiving this because you submitted the contact form at bloomconsultinggrp.com.)`,
	});

	if (error) {
		throw new Error(`Resend rejected the confirmation email: ${error.message}`);
	}
}
