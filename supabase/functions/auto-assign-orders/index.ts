/** AUTO-ASSIGN ORDERS – WITH COMPLETE TELEGRAM INTEGRATION **/

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/* -------------------------------------------
   TELEGRAM CONFIG
-------------------------------------------- */

const ADMIN_BOT = Deno.env.get("TELEGRAM_ADMIN_BOT_TOKEN");
const ADMIN_CHAT = Deno.env.get("TELEGRAM_ADMIN_CHAT_ID");
const STORE_BOT = Deno.env.get("TELEGRAM_STORE_BOT_TOKEN");

/* -------------------------------------------
   TELEGRAM SENDER
-------------------------------------------- */

async function sendTelegram(
  bot: string | undefined,
  chatId: string | undefined,
  text: string,
  type: "admin" | "store" = "admin"
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!bot || !chatId) {
      console.log(`⚠️  ${type} Telegram credentials missing`);
      return { success: false, error: "Missing credentials" };
    }

    const url = `https://api.telegram.org/bot${bot}/sendMessage`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });

    const response = await res.json();

    if (response.ok) {
      console.log(`✅ ${type} Telegram sent successfully`);
      return { success: true };
    } else {
      console.log(`❌ ${type} Telegram failed:`, response.description);
      return { success: false, error: response.description };
    }
  } catch (err) {
    console.log(`❌ ${type} Telegram error:`, err.message);
    return { success: false, error: err.message };
  }
}

/* -------------------------------------------
   STORE RESOLUTION
-------------------------------------------- */

async function resolveStoreId(client: any, id?: string, name?: string) {
  try {
    if (id) {
      const { data } = await client
        .from("stores")
        .select("id, name, telegram_chat_id, telegram_bot_token")
        .eq("id", id)
        .maybeSingle();
      return data || null;
    }

    if (name) {
      const { data } = await client
        .from("stores")
        .select("id, name, telegram_chat_id, telegram_bot_token")
        .ilike("name", name)
        .maybeSingle();
      return data || null;
    }

    return null;
  } catch (err) {
    console.log("❌ resolveStore Error:", err.message);
    return null;
  }
}

/* -------------------------------------------
   CREATE ORDER (NEW)
-------------------------------------------- */

async function createOrder(
  client: any,
  orderCode: string,
  customerName: string,
  customerId?: string,
  shippingType: "fast" | "unified" = "fast",
  orderItems?: any[]
): Promise<{ success: boolean; orderId?: string; message?: string }> {
  try {
    console.log(`\n📥 Incoming request: create_order`);
    console.log(`📦 Order Code: ${orderCode}`);
    console.log(`👤 Customer: ${customerName}`);

    // Insert order
    const { data: order, error: orderError } = await client
      .from("orders")
      .insert({
        order_code: orderCode,
        customer_id: customerId,
        customer_name: customerName,
        shipping_type: shippingType,
        order_status: "pending",
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (orderError) {
      console.error("❌ Failed to create order:", orderError);
      return { success: false, message: orderError.message };
    }

    console.log("✅ Order created:", order.id);

    // Insert order items if provided
    if (orderItems && orderItems.length > 0) {
      const { error: itemsError } = await client
        .from("order_items")
        .insert(
          orderItems.map((item) => ({
            order_id: order.id,
            product_id: item.product_id,
            store_id: item.store_id,
            quantity: item.quantity,
            price: item.price,
          }))
        );

      if (itemsError) {
        console.error("❌ Failed to create order items:", itemsError);
      } else {
        console.log(`✅ Order items created: ${orderItems.length} items`);
      }
    }

    // SEND ADMIN TELEGRAM FOR NEW ORDER
    console.log(`\n📤 Sending admin Telegram notification...`);
    const adminResult = await sendTelegram(
      ADMIN_BOT,
      ADMIN_CHAT,
      `📦 طلب جديد\nرقم: ${orderCode}\nالزبون: ${customerName}`,
      "admin"
    );

    console.log(`📊 Admin notification: ${adminResult.success ? "✅ sent" : "❌ failed"}`);
    console.log(`✅ Order created successfully\n`);

    return { success: true, orderId: order.id, message: "Order created" };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/* -------------------------------------------
   FAST ORDER ASSIGN
-------------------------------------------- */

async function assignFastOrder(
  client: any,
  orderId: string,
  orderCode: string,
  customerName: string,
  rawStoreId?: string,
  rawStoreName?: string
) {
  try {
    console.log(`\n📥 Incoming request: assign_fast_order`);
    console.log(`📦 Order Code: ${orderCode}`);
    console.log(`👤 Customer: ${customerName}`);
    console.log(`🏪 Store ID: ${rawStoreId}`);

    const store = await resolveStoreId(client, rawStoreId, rawStoreName);

    if (!store) {
      console.log("❌ Store not found");
      return { success: false, message: "Store not found" };
    }

    console.log(`✅ Resolved store: ${store.name} (${store.id})`);

    // UPDATE ORDER
    await client
      .from("orders")
      .update({
        assigned_store_id: store.id,
        assigned_store_name: store.name,
        order_status: "assigned",
        assigned_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    console.log("✅ Order updated in database");

    // ADMIN TELEGRAM
    console.log(`\n📤 Sending admin Telegram...`);
    const adminResult = await sendTelegram(
      ADMIN_BOT,
      ADMIN_CHAT,
      `📦 تم تعيين طلب\nرقم: ${orderCode}\nالزبون: ${customerName}\nالمتجر: ${store.name}`,
      "admin"
    );

    console.log(`${adminResult.success ? "✅" : "❌"} Admin telegram ${adminResult.success ? "sent" : "failed"}`);

    // STORE TELEGRAM
    console.log(`\n📤 Sending store Telegram...`);
    let storeResult = { success: false, error: "No store chat ID" };
    if (store.telegram_chat_id) {
      const bot = store.telegram_bot_token || STORE_BOT;
      storeResult = await sendTelegram(
        bot,
        store.telegram_chat_id,
        `🚚 طلب جديد لكم\nالطلب: ${orderCode}\nالزبون: ${customerName}`,
        "store"
      );
      console.log(`${storeResult.success ? "✅" : "❌"} Store telegram ${storeResult.success ? "sent" : "failed"}`);
    } else {
      console.log("⚠️  Store has no Telegram chat ID");
    }

    console.log(`\n✅ Order assigned successfully\n`);

    return {
      success: true,
      message: "Order assigned successfully",
      adminSent: adminResult.success,
      storeSent: storeResult.success,
    };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/* -------------------------------------------
   UNIFIED ORDER SPLIT
-------------------------------------------- */

async function splitUnifiedOrder(
  client: any,
  orderId: string,
  orderCode: string,
  customerName: string,
  items: any[]
) {
  try {
    console.log(`\n📥 Incoming request: split_unified_order`);
    console.log(`📦 Order Code: ${orderCode}`);
    console.log(`👤 Customer: ${customerName}`);

    // Group by store
    const groups = items.reduce((acc: any, item: any) => {
      const key = item.store_id || item.main_store_name;
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});

    const storeIds = Object.keys(groups);
    console.log(`📊 Order split into ${storeIds.length} stores`);

    const storesData: any[] = [];

    // Insert each division and collect store data
    for (const key in groups) {
      const group = groups[key];
      const store = await resolveStoreId(client, group[0].store_id, key);

      if (!store) {
        console.log(`⚠️  Store not found for key: ${key}`);
        continue;
      }

      await client.from("order_divisions").insert({
        order_id: orderId,
        store_id: store.id,
        items: group,
        total_amount: group.reduce(
          (sum: number, x: any) => sum + x.price * x.quantity,
          0
        ),
        status: "pending",
        created_at: new Date().toISOString(),
      });

      console.log(`✅ Division created for: ${store.name}`);
      storesData.push(store);
    }

    // ADMIN TELEGRAM
    console.log(`\n📤 Sending admin Telegram...`);
    const adminResult = await sendTelegram(
      ADMIN_BOT,
      ADMIN_CHAT,
      `🛒 تم تقسيم طلب موحد\nرقم: ${orderCode}\nالزبون: ${customerName}\nعدد المتاجر: ${storesData.length}`,
      "admin"
    );

    console.log(`${adminResult.success ? "✅" : "❌"} Admin telegram ${adminResult.success ? "sent" : "failed"}`);

    // SEND TELEGRAM TO EACH STORE
    console.log(`\n📤 Sending store Telegrams...`);
    const storeResults = [];
    for (const store of storesData) {
      if (store.telegram_chat_id) {
        const bot = store.telegram_bot_token || STORE_BOT;
        const result = await sendTelegram(
          bot,
          store.telegram_chat_id,
          `🚚 طلب جديد لكم\nالطلب: ${orderCode}\nالزبون: ${customerName}`,
          "store"
        );
        storeResults.push({ store: store.name, sent: result.success });
        console.log(`${result.success ? "✅" : "❌"} ${store.name}: ${result.success ? "sent" : "failed"}`);
      } else {
        console.log(`⚠️  ${store.name} has no Telegram chat ID`);
        storeResults.push({ store: store.name, sent: false });
      }
    }

    console.log(`\n✅ Unified order split completed\n`);

    return {
      success: true,
      message: "Unified order split",
      adminSent: adminResult.success,
      storesNotified: storeResults,
    };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/* -------------------------------------------
   TEST TELEGRAM ENDPOINT
-------------------------------------------- */

async function testTelegram(data: any) {
  try {
    const { chat, message, chat_id } = data;

    console.log(`\n🧪 Test request: chat=${chat}, message=${message}`);

    if (chat === "admin") {
      console.log(`📤 Testing admin bot...`);
      const result = await sendTelegram(
        ADMIN_BOT,
        ADMIN_CHAT,
        `🧪 Test Message (Admin):\n${message}`,
        "admin"
      );
      return { success: result.success, type: "admin", error: result.error };
    }

    if (chat === "store") {
      if (!chat_id) {
        return { success: false, error: "chat_id required for store test" };
      }
      console.log(`📤 Testing store bot...`);
      const result = await sendTelegram(
        STORE_BOT,
        chat_id,
        `🧪 Test Message (Store):\n${message}`,
        "store"
      );
      return { success: result.success, type: "store", error: result.error };
    }

    return { success: false, error: 'Invalid chat type. Use "admin" or "store"' };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/* -------------------------------------------
   MAIN HANDLER
-------------------------------------------- */

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const client = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const data = await req.json();
    console.log("========================================");
    console.log("📥 REQUEST RECEIVED");
    console.log("========================================");
    console.log("Payload:", JSON.stringify(data, null, 2));

    // TEST ENDPOINT
    if (data.test === true) {
      const testResult = await testTelegram(data);
      return new Response(JSON.stringify(testResult), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // CREATE NEW ORDER
    if (data.action === "create_order") {
      const result = await createOrder(
        client,
        data.order_code,
        data.customer_name,
        data.customer_id,
        data.shipping_type || "fast",
        data.order_items
      );

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 400,
      });
    }

    // ASSIGN FAST ORDER
    if (data.action === "assign_fast_order") {
      const result = await assignFastOrder(
        client,
        data.order_id,
        data.order_code,
        data.customer_name,
        data.store_id,
        data.store_name
      );

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 400,
      });
    }

    // SPLIT UNIFIED ORDER
    if (data.action === "split_unified_order") {
      const result = await splitUnifiedOrder(
        client,
        data.order_id,
        data.order_code,
        data.customer_name,
        data.order_items
      );

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 400,
      });
    }

    return new Response(
      JSON.stringify({ success: false, message: "Invalid action" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  } catch (err) {
    console.error("❌ ERROR:", err.message);
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
