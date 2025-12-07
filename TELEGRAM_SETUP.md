# 🤖 Telegram Notifications Setup Guide

This guide explains how to set up Telegram notifications for both admin and stores in the auto-assign-orders Edge Function.

## 📋 Table of Contents

1. [Create Telegram Bots](#create-telegram-bots)
2. [Environment Variables](#environment-variables)
3. [Database Schema Updates](#database-schema-updates)
4. [Frontend Integration](#frontend-integration)
5. [Testing](#testing)

---

## 1. Create Telegram Bots

### Create Bot with BotFather

1. Open Telegram and search for **@BotFather**
2. Send `/start` to begin
3. Send `/newbot` to create a new bot
4. Follow the instructions:
   - Choose a name (e.g., "Order Admin Bot")
   - Choose a username (e.g., "@order_admin_bot")
5. **Save the Bot Token** - This is your `TELEGRAM_BOT_TOKEN`

Example token: `123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`

### Get Chat ID for Admin Channel

1. Create a private Telegram channel or group for admin notifications
2. Add the bot to the channel
3. Send a test message in the channel
4. Go to: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - Replace `<YOUR_BOT_TOKEN>` with your actual token
5. Look for `"chat": {"id": -1001234567890}` - This is your `TELEGRAM_ADMIN_CHAT_ID`

### Get Chat ID for Store Channels

For each store:

1. Create a private Telegram channel or group
2. Add the store's bot (or the fallback bot) to the channel
3. Get the chat ID using the same method as above
4. Store this as `telegram_chat_id` in the stores table

---

## 2. Environment Variables

Set these environment variables in your Supabase project:

### Admin Telegram Variables

```bash
TELEGRAM_ADMIN_BOT_TOKEN=123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11
TELEGRAM_ADMIN_CHAT_ID=-1001234567890
```

### Fallback Store Bot Token

```bash
TELEGRAM_STORE_BOT_TOKEN=987654:XYZ-ABC5678ghIkl-zyx57W2v1u123ew22
```

### How to Set Environment Variables in Supabase

1. Go to your Supabase project dashboard
2. Navigate to **Settings → Edge Functions**
3. Add the variables under **Environment Variables**
4. Set each variable with its corresponding value
5. Save and redeploy the function

---

## 3. Database Schema Updates

### Add Telegram Fields to `stores` Table

Run this SQL in your Supabase SQL editor:

```sql
ALTER TABLE stores ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS telegram_bot_token TEXT;
```

### Update Existing Stores

For stores with their own Telegram bot:

```sql
UPDATE stores 
SET 
  telegram_chat_id = '-100123456789',
  telegram_bot_token = 'YOUR_STORE_BOT_TOKEN'
WHERE name = 'Store Name';
```

### Get All Store Telegram IDs

```sql
SELECT id, name, telegram_chat_id, telegram_bot_token FROM stores;
```

---

## 4. Frontend Integration

### Using the Service Method

```typescript
import { UniversalEdgeFunctionsService } from '@/services/universalEdgeFunctionsService';

const edgeFunctionsService = new UniversalEdgeFunctionsService();

// Call the assign fast order with Telegram
const result = await edgeFunctionsService.assignFastOrderWithTelegram(
  orderId: 'abc-123',
  orderCode: 'ORD-001',
  customerId: 'cust-456',
  customerName: 'Ahmed Mohammed',
  storeId: 'store-789',
  storeName: 'متجر الأطعمة السريعة'
);

if (result.success) {
  console.log('✅ Order assigned and notifications sent');
  console.log('Admin Telegram sent:', result.adminTelegramSent);
  console.log('Store Telegram sent:', result.storeTelegramSent);
} else {
  console.error('❌ Failed to assign order:', result.error);
}
```

### Direct Fetch Call (Alternative)

```typescript
const response = await fetch(
  'https://YOUR_SUPABASE_URL/functions/v1/auto-assign-orders',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      action: 'assign_fast_order',
      order_id: 'abc-123',
      order_code: 'ORD-001',
      customer_id: 'cust-456',
      customer_name: 'Ahmed Mohammed',
      store_id: 'store-789',
      store_name: 'متجر الأطعمة السريعة'
    })
  }
);

const result = await response.json();
```

---

## 5. Testing

### Test with Admin Notification

1. Call the assign_fast_order endpoint with valid order data
2. Check the admin Telegram channel for the message:
   ```
   📦 New Order Assigned
   Order: ORD-001
   Customer: Ahmed Mohammed
   Store: متجر الأطعمة السريعة
   ```

### Test with Store Notification

1. Ensure the store has `telegram_chat_id` set in the database
2. Call the assign_fast_order endpoint
3. Check the store's Telegram channel for:
   ```
   🚚 New Order For Your Store
   Order: ORD-001
   Customer: Ahmed Mohammed
   ```

### Debug Missing Notifications

Check the Supabase Function Logs:

1. Go to **Functions → auto-assign-orders → Logs**
2. Look for:
   - `📥 Incoming request: assign_fast_order` - Request received
   - `✅ Resolved store` - Store details fetched
   - `✅ Admin Telegram sent` - Admin notification sent
   - `✅ Store Telegram sent` - Store notification sent
   - `❌ Error` - Any errors encountered

### Common Issues

**Issue**: `Admin Telegram credentials missing`
- **Solution**: Check that TELEGRAM_ADMIN_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID are set in Environment Variables

**Issue**: `Store has no Telegram chat ID`
- **Solution**: Update the store's record with telegram_chat_id in the stores table

**Issue**: Telegram API errors
- **Solution**: Verify the bot is added to the channel/group and has permission to send messages

---

## 📋 Notification Message Format

### Admin Notification
```
📦 New Order Assigned
Order: {order_code}
Customer: {customer_name}
Store: {store_name}
```

### Store Notification
```
🚚 New Order For Your Store
Order: {order_code}
Customer: {customer_name}
```

---

## 🔐 Security Notes

1. **Never commit tokens to git** - Use environment variables only
2. **Use separate bots** for admin and stores when possible
3. **Restrict bot permissions** to only send messages
4. **Store chat IDs securely** - Don't expose them in frontend code
5. **Use Supabase's environment variable system** - Not .env files

---

## 📞 Support

For issues:
1. Check Supabase Edge Function logs
2. Verify all environment variables are set
3. Test bot connectivity: `https://api.telegram.org/bot<TOKEN>/getMe`
4. Ensure bots have permission to send messages in channels
