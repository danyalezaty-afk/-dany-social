import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing Supabase server environment variables.");
    return new Response(JSON.stringify({ error: "server_configuration_error" }), { status: 500, headers });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: expired, error: selectError } = await admin
    .from("messages")
    .select("id,attachment_path")
    .eq("message_type", "audio")
    .not("delete_after", "is", null)
    .lte("delete_after", new Date().toISOString())
    .order("delete_after", { ascending: true })
    .limit(100);

  if (selectError) {
    console.error("Expired voice message lookup failed:", selectError.message);
    return new Response(JSON.stringify({ error: "lookup_failed" }), { status: 500, headers });
  }

  const removedIds: string[] = [];
  const failures: Array<{ id: string; reason: string }> = [];

  for (const message of expired ?? []) {
    if (message.attachment_path) {
      const { error: storageError } = await admin.storage
        .from("messages-media")
        .remove([message.attachment_path]);
      if (storageError) {
        console.error("Voice object removal failed:", message.id, storageError.message);
        failures.push({ id: message.id, reason: "storage_delete_failed" });
        continue;
      }
    }
    removedIds.push(message.id);
  }

  if (removedIds.length) {
    const { error: deleteError } = await admin
      .from("messages")
      .delete()
      .in("id", removedIds)
      .eq("message_type", "audio");

    if (deleteError) {
      console.error("Expired voice message row deletion failed:", deleteError.message);
      return new Response(JSON.stringify({ error: "message_delete_failed" }), {
        status: 500,
        headers,
      });
    }
  }

  return new Response(JSON.stringify({
    processed: (expired ?? []).length,
    deleted: removedIds.length,
    failed: failures.length,
    failures,
  }), { status: 200, headers });
});
