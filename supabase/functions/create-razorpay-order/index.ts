import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'
import { corsHeaders } from "../_shared/cors.ts"

// Basic types for Deno Edge Functions
serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const { order_id, service_name } = body

    if (!order_id) {
      throw new Error('order_id is required')
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase environment variables not configured')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Lookup authoritative order record from public.orders
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, amount_paid, status, payment_status, service_name')
      .eq('id', order_id)
      .maybeSingle()

    if (orderError) {
      console.error('Error fetching order from database:', orderError)
      throw new Error('Failed to query order record')
    }

    if (!order) {
      throw new Error('Order not found')
    }

    // Reject already-paid orders
    if (order.payment_status === 'paid' || order.status === 'delivered') {
      throw new Error('Order has already been paid')
    }

    // Reject cancelled orders
    if (order.status === 'cancelled' || order.payment_status === 'cancelled') {
      throw new Error('Cannot process payment for a cancelled order')
    }

    // Authoritative amount in Rupees from database (ignoring any client amount)
    const authoritativeRupees = Number(order.amount_paid ?? 0)
    if (!Number.isFinite(authoritativeRupees) || authoritativeRupees <= 0) {
      throw new Error('Invalid order amount in database')
    }

    const amountInPaise = Math.round(authoritativeRupees * 100)

    const RAZORPAY_KEY_ID = Deno.env.get('RAZORPAY_KEY_ID')
    const RAZORPAY_KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET')

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      throw new Error('Razorpay keys not configured')
    }

    // Call Razorpay API directly using fetch via Basic Auth
    const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`)

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `receipt_${order_id}`,
        notes: {
          service_name: order.service_name || service_name || 'Service',
          order_id: order_id
        }
      })
    })

    const razorpayOrder = await response.json()

    if (!response.ok) {
      console.error("Razorpay Error:", razorpayOrder)
      throw new Error(`Razorpay API Error: ${razorpayOrder.error?.description || 'Unknown error'}`)
    }

    return new Response(
      JSON.stringify({ 
        id: razorpayOrder.id,
        razorpay_order_id: razorpayOrder.id,
        amount: authoritativeRupees,
        amount_paise: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key_id: RAZORPAY_KEY_ID
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error creating Razorpay order:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
