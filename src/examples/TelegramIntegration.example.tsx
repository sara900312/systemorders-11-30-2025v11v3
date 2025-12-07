/**
 * 🤖 Telegram Integration Example
 * 
 * This file shows how to integrate Telegram notifications
 * when assigning orders in the frontend.
 * 
 * The actual Telegram logic runs on the backend in:
 * supabase/functions/auto-assign-orders/index.ts
 */

import { UniversalEdgeFunctionsService } from '@/services/universalEdgeFunctionsService';
import { useToast } from '@/hooks/use-toast';

// ============================================================================
// EXAMPLE 1: Simple Order Assignment with Telegram
// ============================================================================

export async function assignOrderWithTelegram(
  orderId: string,
  orderCode: string,
  customerId: string,
  customerName: string,
  storeId: string,
  storeName: string
) {
  const edgeFunctionsService = new UniversalEdgeFunctionsService();

  try {
    console.log('📤 Sending order assignment to backend...');

    const result = await edgeFunctionsService.assignFastOrderWithTelegram(
      orderId,
      orderCode,
      customerId,
      customerName,
      storeId,
      storeName
    );

    if (result.success) {
      console.log('✅ Order assigned successfully');
      console.log('Admin Telegram sent:', result.adminTelegramSent);
      console.log('Store Telegram sent:', result.storeTelegramSent);
      return result;
    } else {
      throw new Error(result.error || 'Failed to assign order');
    }
  } catch (error) {
    console.error('❌ Error assigning order:', error);
    throw error;
  }
}

// ============================================================================
// EXAMPLE 2: React Component with Telegram Integration
// ============================================================================

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface AssignOrderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  order: {
    id: string;
    order_code: string;
    customer_id: string;
    customer_name: string;
  };
  store: {
    id: string;
    name: string;
  };
  onSuccess?: () => void;
}

export const AssignOrderWithTelegramDialog: React.FC<AssignOrderDialogProps> = ({
  isOpen,
  onClose,
  order,
  store,
  onSuccess
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [telegramStatus, setTelegramStatus] = useState<{
    adminSent?: boolean;
    storeSent?: boolean;
  }>({});
  const { toast } = useToast();

  const handleAssign = async () => {
    setIsLoading(true);
    setStatus('sending');

    try {
      const result = await assignOrderWithTelegram(
        order.id,
        order.order_code,
        order.customer_id,
        order.customer_name,
        store.id,
        store.name
      );

      setTelegramStatus({
        adminSent: result.adminTelegramSent,
        storeSent: result.storeTelegramSent
      });

      setStatus('success');

      toast({
        title: '✅ Order Assigned',
        description: `Order ${order.order_code} assigned to ${store.name}\nTelegram notifications sent!`
      });

      setTimeout(() => {
        onClose();
        onSuccess?.();
      }, 2000);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setErrorMessage(message);
      setStatus('error');

      toast({
        title: '❌ Assignment Failed',
        description: message,
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogTitle>Assign Order with Telegram Notifications</DialogTitle>
        <DialogDescription>
          This will assign the order to the store and send Telegram notifications to both admin and store.
        </DialogDescription>

        <div className="space-y-4 my-4">
          {/* Order Details */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
            <h4 className="font-semibold text-blue-900">Order Details</h4>
            <div className="text-sm space-y-1">
              <p><span className="font-medium">Code:</span> {order.order_code}</p>
              <p><span className="font-medium">Customer:</span> {order.customer_name}</p>
              <p><span className="font-medium">Assigned to:</span> {store.name}</p>
            </div>
          </div>

          {/* Status Display */}
          {status === 'sending' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-yellow-600 animate-spin" />
              <div>
                <p className="font-medium text-yellow-900">Sending notifications...</p>
                <p className="text-sm text-yellow-800">Contacting Telegram API</p>
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <p className="font-medium text-green-900">Order assigned successfully!</p>
              </div>

              <div className="text-sm space-y-1 mt-3">
                <div className="flex items-center gap-2">
                  {telegramStatus.adminSent ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>✅ Admin Telegram notification sent</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-yellow-600" />
                      <span>⚠️ Admin notification not sent</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {telegramStatus.storeSent ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>✅ Store Telegram notification sent</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-yellow-600" />
                      <span>⚠️ Store notification not sent</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <p className="font-medium text-red-900">Assignment Failed</p>
              </div>
              <p className="text-sm text-red-800">{errorMessage}</p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={isLoading || status === 'success'}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Assigning...
              </>
            ) : (
              'Assign Order'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ============================================================================
// EXAMPLE 3: Direct Fetch Implementation (No Service Class)
// ============================================================================

export async function assignOrderDirect(
  orderId: string,
  orderCode: string,
  customerId: string,
  customerName: string,
  storeId: string,
  storeName: string
) {
  const SUPABASE_URL = 'https://YOUR_SUPABASE_URL.supabase.co';

  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/auto-assign-orders`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: 'assign_fast_order',
        order_id: orderId,
        order_code: orderCode,
        customer_id: customerId,
        customer_name: customerName,
        store_id: storeId,
        store_name: storeName
      })
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to assign order');
  }

  const result = await response.json();
  return result;
}

// ============================================================================
// EXAMPLE 4: Hook for Order Assignment
// ============================================================================

export function useOrderAssignmentWithTelegram() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const assignOrder = async (
    orderId: string,
    orderCode: string,
    customerId: string,
    customerName: string,
    storeId: string,
    storeName: string
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await assignOrderWithTelegram(
        orderId,
        orderCode,
        customerId,
        customerName,
        storeId,
        storeName
      );

      toast({
        title: '✅ Order Assigned',
        description: `Telegram notifications sent to admin and ${storeName}`
      });

      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);

      toast({
        title: '❌ Error',
        description: message,
        variant: 'destructive'
      });

      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  return { assignOrder, isLoading, error };
}

// ============================================================================
// EXAMPLE 5: Usage in a Component
// ============================================================================

export function OrderListWithAssignment() {
  const { assignOrder, isLoading } = useOrderAssignmentWithTelegram();
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null);

  const handleAssignOrder = async (order: any, store: any) => {
    try {
      await assignOrder(
        order.id,
        order.order_code,
        order.customer_id,
        order.customer_name,
        store.id,
        store.name
      );

      // Refresh order list or update UI
      setSelectedOrder(null);
      setSelectedStore(null);
    } catch (error) {
      console.error('Failed to assign order:', error);
    }
  };

  return (
    <div className="space-y-4">
      {/* Your order list component */}
      {/* When clicking assign button, call: */}
      {/* handleAssignOrder(order, store) */}
    </div>
  );
}

// ============================================================================
// EXPECTED RESPONSE
// ============================================================================

/*
Success Response:
{
  "success": true,
  "message": "Fast order assigned successfully",
  "adminTelegramSent": true,
  "storeTelegramSent": true
}

Error Response:
{
  "success": false,
  "message": "Failed to assign fast order",
  "error": "Store has no Telegram chat ID"
}

Edge Function Logs (check Supabase dashboard):
📥 Incoming request: assign_fast_order
🏪 Assigning fast order ORD-001 to store store-789
✅ Resolved store: متجر الأطعمة السريعة (store-789)
✅ Admin Telegram notification sent
✅ Store Telegram notification sent
✅ Fast order assigned successfully
*/
