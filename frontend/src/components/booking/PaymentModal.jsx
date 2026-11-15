import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import ErrorMessage from '../common/ErrorMessage';
import { useToast } from '../../context/ToastContext';

function rupee(amount) {
  const number = Number(amount || 0);
  const hasPaise = Math.round(number * 100) % 100 !== 0;
  return `₹${number.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function PaymentModal({
  open,
  onClose,
  trip,
  selected,
  total,
  onConfirmPayment,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [method, setMethod] = useState('upi'); // 'upi' | 'card' | 'netbanking'
  const [upiId, setUpiId] = useState('abc@sbi');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [bank, setBank] = useState('sbi');
  const [paying, setPaying] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const titleId = useId();
  const onCloseRef = useRef(onClose);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setMethod('upi');
      setUpiId('abc@sbi');
      setPaying(false);
      setSuccess(false);
      setError('');
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (event) => {
      if (event.key === 'Escape' && !paying && !success) {
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, paying, success]);

  if (!open) return null;

  const seatWord = selected.length === 1 ? 'seat' : 'seats';

  const handlePay = async (e) => {
    e.preventDefault();
    if (paying || success) return;

    setPaying(true);
    setError('');

    try {
      const created = await onConfirmPayment();
      setPaying(false);
      setSuccess(true);

      const seatList = (selected || []).sort((a, b) => Number(a) - Number(b)).join(', ');
      toast.success({
        title: 'Booking confirmed',
        message: `Seats ${seatList} on ${trip?.origin} → ${trip?.destination} are booked.`,
      });

      // Re-route back to the ticket page after displaying success
      window.setTimeout(() => {
        navigate(`/bookings/${created.id}`);
      }, 1600);
    } catch (err) {
      setPaying(false);
      const isTaken = err.code === 'SEAT_ALREADY_BOOKED' || err.status === 409;
      const msg = isTaken
        ? 'That seat was just taken. Please close and pick another seat.'
        : err.message || "Your card wasn't charged. Try again or use another method.";
      setError(msg);

      toast.error({
        title: 'Payment failed',
        message: msg,
        action: {
          label: 'Try again',
          onClick: () => {
            const form = document.querySelector('.payment-modal__form');
            if (form) form.requestSubmit();
          },
        },
      });
    }
  };

  return createPortal(
    <div
      className="payment-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="payment-modal__backdrop"
        onClick={() => {
          if (!paying && !success) onClose();
        }}
      />
      <div className="payment-modal__card">
        {/* Mint Header */}
        <div className="payment-modal__header">
          <div className="payment-modal__header-left">
            <h2 id={titleId} className="payment-modal__title">
              Complete payment
            </h2>
            <p className="payment-modal__subtitle">
              {trip?.origin} → {trip?.destination} · {selected.length} {seatWord}
            </p>
          </div>

          <div className="payment-modal__header-right">
            <button
              type="button"
              className="payment-modal__close"
              aria-label="Close payment"
              disabled={paying || success}
              onClick={onClose}
            >
              ×
            </button>
            <div className="payment-modal__amount-box">
              <span className="payment-modal__amount-label">Amount</span>
              <span className="payment-modal__amount-value">{rupee(total)}</span>
            </div>
          </div>
        </div>

        {/* Modal Body: Success or Payment Form */}
        <div className="payment-modal__body">
          {success ? (
            <div className="payment-modal__success">
              <div className="payment-modal__success-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h3 className="payment-modal__success-title">Payment successful</h3>
              <p className="payment-modal__success-subtitle">
                Your seats are booked. Taking you to your ticket...
              </p>
            </div>
          ) : (
            <form onSubmit={handlePay} className="payment-modal__form">
              {/* Payment Method Selector Tabs */}
              <div className="payment-modal__tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'upi'}
                  className={`payment-modal__tab ${method === 'upi' ? 'is-active' : ''}`}
                  onClick={() => setMethod('upi')}
                >
                  UPI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'card'}
                  className={`payment-modal__tab ${method === 'card' ? 'is-active' : ''}`}
                  onClick={() => setMethod('card')}
                >
                  Card
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'netbanking'}
                  className={`payment-modal__tab ${method === 'netbanking' ? 'is-active' : ''}`}
                  onClick={() => setMethod('netbanking')}
                >
                  Net banking
                </button>
              </div>

              {/* Tab Form Content */}
              <div className="payment-modal__fields">
                {method === 'upi' && (
                  <div className="payment-modal__field">
                    <label htmlFor="payment-upi-id">UPI ID</label>
                    <input
                      id="payment-upi-id"
                      type="text"
                      required
                      placeholder="e.g. name@upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                )}

                {method === 'card' && (
                  <div className="payment-modal__field">
                    <label htmlFor="payment-card-num">Card Number</label>
                    <input
                      id="payment-card-num"
                      type="text"
                      required
                      placeholder="4532 •••• •••• 8901"
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                    <div className="payment-modal__card-row">
                      <div className="payment-modal__field-half">
                        <label htmlFor="payment-card-exp">Expiry</label>
                        <input
                          id="payment-card-exp"
                          type="text"
                          required
                          placeholder="MM/YY"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                        />
                      </div>
                      <div className="payment-modal__field-half">
                        <label htmlFor="payment-card-cvv">CVV</label>
                        <input
                          id="payment-card-cvv"
                          type="password"
                          required
                          placeholder="•••"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {method === 'netbanking' && (
                  <div className="payment-modal__field">
                    <label htmlFor="payment-bank-select">Select Bank</label>
                    <select
                      id="payment-bank-select"
                      value={bank}
                      onChange={(e) => setBank(e.target.value)}
                    >
                      <option value="sbi">State Bank of India</option>
                      <option value="hdfc">HDFC Bank</option>
                      <option value="icici">ICICI Bank</option>
                      <option value="axis">Axis Bank</option>
                      <option value="kotak">Kotak Mahindra Bank</option>
                      <option value="pnb">Punjab National Bank</option>
                    </select>
                  </div>
                )}
              </div>

              {error && (
                <div style={{ marginTop: '0.75rem' }}>
                  <ErrorMessage message={error} />
                </div>
              )}

              {/* Action Button */}
              <button
                type="submit"
                className="payment-modal__submit"
                disabled={paying}
              >
                {paying ? 'Processing payment…' : `Pay ${rupee(total)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
