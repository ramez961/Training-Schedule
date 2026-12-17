import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const url = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !anonKey || !adminKey) throw new Error("Supabase credentials are unavailable.");
const auth = { persistSession: false, autoRefreshToken: false };
const originAllowed = "https://ramez961.github.io";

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
  const { data: { user }, error: sessionError } = await caller.auth.getUser(authorization.slice(7));
  if (sessionError || !user) return reply({ message: "Sign in as the owner." }, 401);
  const { data: role, error: roleError } = await caller.rpc("form_access_state");
  if (roleError || role !== "owner") return reply({ message: "Owner access is required." }, 403);

  let info;
  try {
    info = await request.json();
  } catch {
    return reply({ message: "Enter the member's name and email." }, 400);
  }
  const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const firstName = clean(info?.firstName);
  const lastName = clean(info?.lastName);
  const email = clean(info?.email).toLowerCase();
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80 ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply({ message: "Enter the member's name and a valid email address." }, 400);
  }

  const admin = createClient(url, adminKey, { auth });
  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email });
  if (error || !data?.properties?.hashed_token || !data?.user?.id) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return reply({ message: "This email already has an active sign-in. Search for it in Members." }, 409);
    }
    return reply({ message: "Could not create the setup link. Try again." }, 502);
  }
  const profile = await admin.from("profiles").update({
    first_name: firstName, last_name: lastName, contact_email: email,
  }).eq("id", data.user.id).select("id").single();
  if (profile.error) {
    // Retrying for an unconfirmed email regenerates the link for the existing account.
    return reply({ message: "Could not finish the member profile. Try again with the same email." }, 502);
  }

  return reply({ memberId: data.user.id, token: data.properties.hashed_token });
});
