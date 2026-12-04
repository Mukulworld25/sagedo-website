import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'
import { corsHeaders } from "../_shared/cors.ts"
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts"

// Function to encode text to buffer
const encoder = new TextEncoder()

// Function to create HMAC SHA-256 Digest
async function generateHmac(message: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message))
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_id } = await req.json()

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !order_id) {
      throw new Error('Missing payment verification data')
    }

    const RAZORPAY_KEY_ID = Deno.env.get('RAZORPAY_KEY_ID')
    const RAZORPAY_KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET')

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      throw new Error('Razorpay keys not configured')
    }

    // 1. Verify HMAC SHA-256 signature
    const signatureBody = `${razorpay_order_id}|${razorpay_payment_id}`
    const expectedSignature = await generateHmac(signatureBody, RAZORPAY_KEY_SECRET)

    if (expectedSignature !== razorpay_signature) {
      throw new Error('Invalid payment signature')
    }

    // 2. Connect to Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase environment variables not configured')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Lookup order
    const { data: order, error: orderFetchError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', order_id)
      .maybeSingle()

    if (orderFetchError) {
      console.error('Error fetching order for verification:', orderFetchError)
      throw new Error('Failed to query order record')
    }

    if (!order) {
      throw new Error('Order not found')
    }

    // 3. Idempotency Check: if already marked paid, return success immediately
    if (order.payment_status === 'paid') {
      console.log(`[Idempotent] Order ${order_id} is already marked paid. Skipping duplicate processing.`)
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Payment already verified (idempotent)',
          order 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 4. Verify paid amount directly with Razorpay API
    const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`)
    const rzpRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
      headers: {
        'Authorization': `Basic ${auth}`
      }
    })

    if (!rzpRes.ok) {
      const errText = await rzpRes.text()
      console.error('Failed to fetch payment details from Razorpay:', errText)
      throw new Error('Failed to verify payment status with payment provider')
    }

    const paymentData = await rzpRes.json()

    // Ensure payment belongs to the expected Razorpay order
    if (paymentData.order_id && paymentData.order_id !== razorpay_order_id) {
      console.error(`❌ ORDER ID MISMATCH: Razorpay payment belongs to ${paymentData.order_id}, but request specified ${razorpay_order_id}`)
      throw new Error('Payment order ID mismatch')
    }

    // Authoritative expected amount in paise from public.orders
    const expectedPaise = Math.round(Number(order.amount_paid ?? 0) * 100)

    if (paymentData.amount !== expectedPaise) {
      console.error(`❌ AMOUNT MISMATCH DETECTED for Order ${order_id}: Expected ${expectedPaise} paise, but Razorpay reported ${paymentData.amount} paise.`)
      throw new Error(`Amount mismatch: Paid amount ${paymentData.amount} paise does not match order amount ${expectedPaise} paise`)
    }

    // 5. Update order status to paid
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({ 
        payment_status: 'paid',
        payment_id: razorpay_payment_id,
        status: order.status === 'pending' ? 'processing' : order.status,
        updated_at: new Date().toISOString()
      })
      .eq('id', order_id)
      .select()
      .single()

    if (updateError) {
      console.error("Error updating order status in Supabase:", updateError)
      throw new Error('Payment verified, but failed to update order status')
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Payment verified successfully',
        order: updatedOrder 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Payment Verification Error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
