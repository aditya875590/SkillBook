import api from './api'
import type { ApiResponse } from '../types'

interface Order { keyId: string; orderId: string; amount: number; currency: string }
interface Verification { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
interface CheckoutOptions {
  key: string; order_id: string; amount: number; currency: string; name: string; description: string
  handler: (response: Verification) => void
  modal: { ondismiss: () => void }
  theme: { color: string }
}
declare global {
  interface Window { Razorpay?: new (options: CheckoutOptions) => { open: () => void } }
}

let scriptPromise: Promise<void> | null = null
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      const timeout = window.setTimeout(() => { script.remove(); reject(new Error('Payment checkout timed out. Please retry.')) }, 15000)
      script.onload = () => { clearTimeout(timeout); resolve() }
      script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('Unable to load Razorpay. Check your connection and retry.')) }
      document.head.appendChild(script)
    }).catch(error => { scriptPromise = null; throw error })
  }
  return scriptPromise
}

export async function payWithRazorpay(bookingId: string): Promise<boolean> {
  await loadCheckout()
  const { data } = await api.post<ApiResponse<Order>>(`/bookings/${bookingId}/razorpay/order`)
  if (!data.data || !window.Razorpay) throw new Error(data.error || 'Unable to start checkout')
  const order = data.data
  return new Promise<boolean>((resolve, reject) => {
    let verifying = false
    const checkout = new window.Razorpay!({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: order.currency,
      name: 'SkillBook', description: order.keyId.startsWith('rzp_test_') ? 'Sandbox Mode — No Real Money Will Be Charged' : 'Your tutoring session',
      theme: { color: '#315e52' },
      handler: response => {
        verifying = true
        api.post(`/bookings/${bookingId}/razorpay/verify`, response)
          .then(() => resolve(true)).catch(reject)
      },
      modal: { ondismiss: () => { if (!verifying) resolve(false) } },
    })
    checkout.open()
  })
}
