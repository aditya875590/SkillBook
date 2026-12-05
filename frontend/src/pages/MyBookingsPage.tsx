import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { payWithRazorpay } from '../services/payments'
import api from '../services/api'
import { AppShell } from '../components/AppShell'
import { BookingChat } from '../components/BookingChat'
import { LessonTools } from '../components/LessonTools'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Alert'
import { Spinner } from '../components/ui/Spinner'
import { getStoredUser } from '../services/auth'
import {
  cancelBooking,
  createCheckout,
  listMyBookings,
} from '../services/bookings'
import type { Booking, PaymentStatus } from '../types'

const STATUS_CLASSES: Record<Booking['status'], string> = {
  PENDING_PAYMENT: 'state-pending',
  PENDING_APPROVAL: 'state-pending',
  CONFIRMED: 'bg-success-bg text-success',
  CANCELLED: 'bg-surface-input text-text-secondary',
  COMPLETED: 'bg-primary/10 text-primary',
}

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Payment pending',
  PAID: 'Paid',
  FAILED: 'Payment failed',
  REFUND_PENDING: 'Refund processing',
  REFUND_FAILED: 'Refund failed — contact support',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partially refunded',
}

const PAYMENT_CLASSES: Record<PaymentStatus, string> = {
  PENDING: 'text-text-secondary',
  PAID: 'text-success',
  FAILED: 'text-danger',
  REFUND_PENDING: 'text-text-secondary',
  REFUND_FAILED: 'text-danger',
  REFUNDED: 'text-text-secondary',
  PARTIALLY_REFUNDED: 'text-text-secondary',
}

function canCancel(booking: Booking): boolean {
  return (
    ['CONFIRMED','PENDING_PAYMENT'].includes(booking.status) &&
    new Date(booking.slot.startAt).getTime() > Date.now()
  )
}

function canPay(booking: Booking): boolean {
  if (!booking.paymentRequired || !['CONFIRMED','PENDING_PAYMENT'].includes(booking.status) || booking.amount <= 0 || Date.parse(booking.slot.startAt) <= Date.now()) return false
  if (booking.reservationExpiresAt && Date.parse(booking.reservationExpiresAt) <= Date.now()) return false
  if (!booking.payment) return true
  return booking.payment.status === 'PENDING' || booking.payment.status === 'FAILED'
}

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(value)
}

function MyBookingsPage() {
  const user = getStoredUser()
  const role = user?.role
  const [openChat, setOpenChat] = useState<string | null>(null)

  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [payingId, setPayingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  const [success, setSuccess] = useState('')
  const [provider, setProvider] = useState<'RAZORPAY' | 'STRIPE'>('STRIPE')
  const [paymentEnvironment,setPaymentEnvironment] = useState<{mode:string;mockEnabled:boolean}>()
  useEffect(()=>{api.get('/payment/settings').then(({data})=>setPaymentEnvironment(data.data)).catch(()=>{})},[])
  const [filter, setFilter] = useState<'ALL' | Booking['status']>('ALL')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    listMyBookings()
      .then(setBookings)
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'Failed to load your bookings',
        )
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (role !== 'USER' && role !== 'TUTOR') return
    load()
    let active=true
    const refresh=()=>{if(document.visibilityState==='visible') listMyBookings()
      .then(rows=>{if(active)setBookings(rows)}).catch(()=>{/* keep current bookings while offline */})}
    window.addEventListener('focus',refresh)
    const timer=window.setInterval(refresh,10000)
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
  }, [role, load])

  const handleCancel = async (booking: Booking) => {
    setCancellingId(booking.id)
    setError('')
    try {
      await cancelBooking(booking.id)
      load()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to cancel this booking',
      )
    } finally {
      setCancellingId(null)
    }
  }

  const handlePay = async (booking: Booking) => {
    setPayingId(booking.id)
    setError('')
    try {
      if ((booking.payment?.provider || provider) === 'RAZORPAY') {
        const paid = await payWithRazorpay(booking.id)
        setSuccess(paid ? 'Payment verified. Your lesson is booked and paid!' : 'Checkout closed. Your booking is saved; you can retry payment here.')
        load()
        return
      }
      const result = await createCheckout(booking.id)
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
      } else {
        load()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to start payment',
      )
    } finally {
      setPayingId(null)
    }
  }

  if (!user || (role !== 'USER' && role !== 'TUTOR')) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl">
          <Alert type="error">
            Sign in as a user or teacher to view bookings.
          </Alert>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="bookings-page">
        <header className="workspace-head"><p className="eyebrow">{role === 'TUTOR' ? 'Your teaching week' : 'Your learning journey'}</p><h1>My bookings</h1><p>{role === 'TUTOR' ? 'A little preparation. A great lesson. Keep your sessions in view.' : 'Make room for progress. Your lessons, requests, and payments, together.'}</p></header>
        {!loading && !error && <div className="booking-overview" aria-label="Lesson overview">
          <div><strong>{bookings.filter(b => b.status === 'CONFIRMED' && Date.parse(b.slot.startAt) > Date.now()).length}</strong><span>Upcoming lessons</span></div>
          <div><strong>{bookings.filter(b => b.status === 'PENDING_APPROVAL').length}</strong><span>Awaiting approval</span></div>
          <div><strong>{bookings.filter(b => b.status === 'COMPLETED').length}</strong><span>Completed lessons</span></div>
          <Link className="sb-link-button" to={role === 'TUTOR' ? '/inbox?tab=requests' : '/discover'}>{role === 'TUTOR' ? 'View student requests' : 'Find your next tutor'}</Link>
        </div>}
        {paymentEnvironment?.mode==='sandbox' && <Alert type="info"><strong>Sandbox Mode — No Real Money Will Be Charged</strong><p>Stripe test card: 4242 4242 4242 4242, any future expiry, any 3-digit CVC. Decline: 4000 0000 0000 0002. Use only test details. <a href="https://docs.stripe.com/testing" target="_blank" rel="noreferrer" className="underline">Official test instructions</a></p></Alert>}
        {params.get('booked') && bookings.some(b => b.id === params.get('booked')) && <Alert type="success">Booking saved! {bookings.find(b => b.id === params.get('booked'))?.status==='PENDING_PAYMENT' ? 'Your time is reserved temporarily. Complete checkout below to confirm your lesson.' : 'Check the current lesson status below.'}</Alert>}
        {params.get('payment') === 'success' && <Alert type="success">Checkout completed. Payment status updates after the payment provider confirms it.</Alert>}
        {params.get('payment') === 'cancelled' && <Alert type="info">Checkout cancelled. Your booking is saved and you can retry payment.</Alert>}
        {success && <Alert type="success" onDismiss={() => setSuccess('')}>{success}</Alert>}
        <div className="my-4 flex flex-wrap items-end justify-between gap-3">
          <label className="text-sm font-medium">Show lessons
            <select className="ml-2 rounded-lg border border-border bg-surface p-2" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
              <option value="ALL">All lessons</option><option value="PENDING_APPROVAL">Awaiting approval</option><option value="PENDING_PAYMENT">Awaiting payment</option><option value="CONFIRMED">Scheduled</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          {role === 'USER' && bookings.some(canPay) && <label className="text-sm font-medium">Payment method
            <select className="ml-2 rounded-lg border border-border bg-surface p-2" disabled={payingId !== null} value={provider} onChange={e => setProvider(e.target.value as typeof provider)}>
              <option value="STRIPE">Stripe</option><option value="RAZORPAY">Razorpay</option>
            </select>
          </label>}
        </div>

        {error && <Alert type="error">{error}</Alert>}
        {role === 'TUTOR' && !loading && !error && <section aria-label="Tutor analytics" className="my-4 grid gap-2 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
          <p><b>{bookings.filter(b=>b.status==='CONFIRMED').length}</b> scheduled</p>
          <p><b>{bookings.filter(b=>b.status==='COMPLETED').length}</b> completed</p>
          <div>{[...new Set(bookings.map(b => b.currency))].map(currency => <p key={currency}><b>{formatMoney(bookings.filter(b => b.currency === currency).reduce((s,b)=>s+(b.payment && ['PAID','PARTIALLY_REFUNDED','REFUNDED'].includes(b.payment.status)?b.payment.amount-(b.payment.refundAmount||0):0),0),currency)}</b> net payments</p>)}</div></section>}

        {loading ? (
          <div className="flex justify-center py-20 text-text-secondary">
            <Spinner size="lg" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-text-secondary shadow-sm">
            {role === 'TUTOR' ? 'Your booked lessons will appear here.' : 'You have no bookings yet. Find a tutor to book a session.'}
            {role === 'USER' && <Link className="mt-3 block text-primary underline" to="/discover">Find a teacher</Link>}
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {bookings.filter(b => filter === 'ALL' || b.status === filter).map((booking) => (
              <li
                key={booking.id}
                id={`booking-${booking.id}`}
                className="rounded-xl border border-border bg-surface p-5 shadow-sm"
              >
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Avatar size="sm" {...(role === 'TUTOR' ? {userId:booking.student.id,name:booking.student.name} : {userId:booking.tutor.id,name:booking.tutor.name})}/>
                      <h2 className="m-0 text-base font-semibold text-text">
                        {role === 'TUTOR' ? booking.student.name : booking.tutor.name}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASSES[booking.status]}`}
                      >
                        {booking.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-secondary">
                      {new Date(booking.slot.startAt).toLocaleString()}
                      {' – '}
                      {new Date(booking.slot.endAt).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-text">
                      {booking.paymentRequired ? formatMoney(booking.amount, booking.currency) : 'No payment required'}
                    </p>
                    {booking.payment && (
                      <p
                        className={`text-xs font-medium ${PAYMENT_CLASSES[booking.payment.status]}`}
                      >
                        {PAYMENT_LABELS[booking.payment.status]}
                        {['REFUNDED','PARTIALLY_REFUNDED'].includes(booking.payment.status) && booking.payment.refundAmount !== null &&
                          booking.payment.refundAmount > 0 &&
                          ` – refunded ${formatMoney(
                            booking.payment.refundAmount,
                            booking.payment.currency,
                          )}`}
                      </p>
                    )}
                    {!booking.payment && booking.paymentRequired && <p className="text-xs text-text-secondary">Payment pending</p>}
                    {booking.status==='PENDING_APPROVAL'&&<p className="text-sm">Waiting for teacher approval. <Link className="underline text-primary" to={`/inbox?tab=requests&to=${role==='TUTOR'?booking.student.id:booking.tutor.id}`}>Manage request ↗</Link></p>}
                    {booking.status==='PENDING_PAYMENT' && booking.reservationExpiresAt && <p className="text-xs">Reserved until {new Date(booking.reservationExpiresAt).toLocaleTimeString()}. Unpaid reservations expire automatically.</p>}
                    {booking.payment?.provider==='MOCK' && <strong className="text-sm">LOCAL MOCK — No money moved</strong>}
                    {booking.message && (
                      <p className="mt-2 text-sm italic text-text-secondary">
                        "{booking.message}"
                      </p>
                    )}
                    {booking.status === 'CANCELLED' &&
                      booking.refundAmount !== null && (
                        <p className="mt-1 text-sm text-text-secondary">
                          Refund:{' '}
                          {formatMoney(booking.refundAmount, booking.currency)}
                          {booking.cancellationFee &&
                            booking.cancellationFee > 0 &&
                            ` (fee ${formatMoney(
                              booking.cancellationFee,
                              booking.currency,
                            )})`}
                        </p>
                      )}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
                    {booking.status!=='PENDING_APPROVAL'&&<Button variant="secondary" aria-expanded={openChat === booking.id}
                      onClick={() => setOpenChat(openChat === booking.id ? null : booking.id)}>
                      {openChat === booking.id ? 'Close chat' : 'Chat'}
                    </Button>}
                    {role === 'USER' && canPay(booking) && booking.payment?.provider!=='MOCK' && (
                      <Button
                        variant="primary"
                        loading={payingId === booking.id}
                        disabled={payingId !== null}
                        onClick={() => handlePay(booking)}
                      >
                        Pay with {(booking.payment?.provider || provider) === 'RAZORPAY' ? 'Razorpay' : 'Stripe'}
                      </Button>
                    )}
                    {role==='USER' && canPay(booking) && paymentEnvironment?.mockEnabled && (!booking.payment || booking.payment.provider==='MOCK') && <details>
                      <summary>Local mock payment simulator</summary>
                      <p className="text-xs">Development only — no payment provider is contacted.</p>
                      {['success','failed','pending','expired'].map(outcome=><button key={outcome} disabled={payingId!==null} className="m-1 rounded border p-2 text-sm" onClick={async()=>{
                        setPayingId(booking.id)
                        try {const {data}=await api.post(`/bookings/${booking.id}/mock-payment`,{outcome});setSuccess(data.data);load()}
                        catch {setError('Simulation failed. Check the reservation and local mock configuration.')}
                        finally {setPayingId(null)}
                      }}>Simulate {outcome}</button>)}
                    </details>}
                    {role === 'USER' && canCancel(booking) && (
                      <Button
                        variant="danger"
                        loading={cancellingId === booking.id}
                        onClick={() => handleCancel(booking)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
                {openChat === booking.id && <BookingChat bookingId={booking.id} userId={user.id}
                  partner={role === 'TUTOR' ? booking.student.name : booking.tutor.name} />}
                <LessonTools b={booking} tutor={role==='TUTOR'}/>
              </li>
            ))}
          </ul>
        )}
        {!loading && bookings.length > 0 && !bookings.some(b => filter === 'ALL' || b.status === filter) && <p className="py-8 text-center text-text-secondary">No lessons in this category.</p>}
      </div>
    </AppShell>
  )
}

export default MyBookingsPage
