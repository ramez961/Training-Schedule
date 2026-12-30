import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// Lets the owner give one member a way to choose their password:
//   send "email": Supabase Auth emails the link.
//   send "link":  returns a one-time token, so the owner can pass the link on another way.
// A member who has never confirmed their email gets an invite; everyone else gets a password reset.
const url = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !anonKey || !adminKey) throw new Error("Supabase credentials are unavailable.");
const auth = { persistSession: false, autoRefreshToken: false };
const originAllowed = "https://ramez961.github.io";
const redirectTo = originAllowed + "/Training-Schedule/reset-password.html";

Deno.serve(async (request) => {
  const headers = {
    "Access-Control-Allow-Origin": originAllowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Cache-Control": "no-store",
  };
  const reply = (body: object, status = 200) => Response.json(body, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply({ message: "Method unavailable." }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply({ message: "Sign in as the owner." }, 401);
  const caller = createClient(url, anonKey, { auth, global: { headers: { Authorization: authorization } } });
  const { data: { user: owner }, error: sessionError } = await caller.auth.getUser(authorization.slice(7));
  if (sessionError || !owner) return reply({ message: "Sign in as the owner." }, 401);
  const { data: role, error: roleError } = await caller.rpc("form_access_state");
  if (roleError || role !== "owner") return reply({ message: "Owner access is required." }, 403);

  const info = await request.json().catch(() => null);
  const memberId = typeof info?.memberId === "string" ? info.memberId : "";
  const send = info?.send;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(memberId) || !["email", "link"].includes(send)) {
    return reply({ message: "Choose a member." }, 400);
  }

  const admin = createClient(url, adminKey, { auth });
  const [target, targetRole] = await Promise.all([
    admin.auth.admin.getUserById(memberId),
    admin.from("user_roles").select("role").eq("user_id", memberId).eq("role", "owner"),
  ]);
  const email = target.data?.user?.email;
  if (target.error || !email) return reply({ message: "This member has no sign-in email." }, 404);
  if (targetRole.error) return reply({ message: "Could not check this account. Try again." }, 502);
  if (targetRole.data.length) return reply({ message: "Use Forgot your password on the sign-in page for the owner account." }, 403);

  const type = target.data.user.email_confirmed_at ? "recovery" : "invite";
  // Recorded first, so a link never exists without a trace of who asked for it.
  const audit = await admin.from("audit_logs").insert({
    actor_id: owner.id, entity_table: "profiles", entity_id: memberId, operation: "UPDATE",
    previous_values: {}, new_values: { password_link: type, sent_by: send },
    reason: send === "email" ? "Password link emailed" : "Password link created for the owner to share",
  });
  if (audit.error) return reply({ message: "Could not record this action. Try again." }, 502);

  if (send === "link") {
    const { data, error } = await admin.auth.admin.generateLink({ type, email });
    if (error || !data?.properties?.hashed_token) return reply({ message: "Could not create the link. Try again." }, 502);
    return reply({ type, token: data.properties.hashed_token });
  }

  const { error } = type === "invite"
    ? await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
    : await admin.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) {
    console.error("Password email failed:", error.code, error.status);
    if (error.status === 429) return reply({ message: "Too many emails were sent. Wait a few minutes, or copy the link instead." }, 429);
    return reply({ message: "The email could not be sent. Copy the link and send it yourself." }, 502);
  }
  return reply({ type, email });
});
