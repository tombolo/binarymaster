"use client";

import { useEffect, useMemo, useState } from "react";

export type MpesaDepositInput = {
  phone: string;
  amountKes: number;
};

type DashModalProps = {
  type: "deposit" | "withdraw";
  onClose: () => void;
  onWithdraw: (amount: number) => void | Promise<void>;
  onMpesaDeposit: (input: MpesaDepositInput) => void | Promise<void>;
  mpesaConfigured?: boolean;
  mpesaEnv?: "sandbox" | "production";
  kesPerUsd?: number;
};

export function DashModal({
  type,
  onClose,
  onWithdraw,
  onMpesaDeposit,
  mpesaConfigured = true,
  mpesaEnv = "production",
  kesPerUsd = 130,
}: DashModalProps) {
  const [phone, setPhone] = useState("");
  const [amountKes, setAmountKes] = useState("1000");
  const [withdrawAmount, setWithdrawAmount] = useState("100");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = type === "deposit" ? "Deposit via M-Pesa" : "Withdraw funds";

  const estimatedUsd = useMemo(() => {
    const kes = Number(amountKes);
    if (!Number.isFinite(kes) || kes <= 0) return null;
    return Math.round((kes / kesPerUsd) * 100) / 100;
  }, [amountKes, kesPerUsd]);

  useEffect(() => {
    setError(null);
  }, [type]);

  return (
    <div className="dash-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="dash-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dash-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dash-modal-head">
          <h2 id="dash-modal-title">{title}</h2>
          <button type="button" className="dash-modal-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        {type === "deposit" ? (
          <form
            className="dash-modal-body"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              const kes = Math.round(Number(amountKes));
              if (!phone.trim()) {
                setError("Enter your M-Pesa phone number");
                return;
              }
              if (!Number.isFinite(kes) || kes < 1) {
                setError("Enter a valid amount in KES");
                return;
              }
              if (!mpesaConfigured) {
                setError("M-Pesa is not configured on the server yet.");
                return;
              }
              setSubmitting(true);
              try {
                await onMpesaDeposit({ phone: phone.trim(), amountKes: kes });
              } catch {
                setError("Something went wrong. Try again.");
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <label className="dash-field">
              <span>M-Pesa phone number</span>
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0712345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                disabled={submitting}
              />
            </label>
            <label className="dash-field">
              <span>Amount (KES)</span>
              <input
                name="amountKes"
                type="number"
                min="1"
                step="1"
                value={amountKes}
                onChange={(e) => setAmountKes(e.target.value)}
                required
                disabled={submitting}
              />
            </label>
            {estimatedUsd != null && (
              <p className="dash-modal-estimate">
                ≈ <strong>${estimatedUsd.toFixed(2)} USD</strong> credited to Real balance
                <span className="dash-modal-estimate-muted"> (rate: {kesPerUsd} KES / USD)</span>
              </p>
            )}
            <p className="dash-modal-note">
              You will receive an STK push on your M-Pesa number. Enter your PIN to complete the
              payment. Funds are credited to your Real USD balance after confirmation.
              {mpesaEnv === "sandbox" ? " Sandbox test number: 254708374149." : " Live M-Pesa."}
            </p>
            {!mpesaConfigured && (
              <p className="dash-modal-error">
                Server M-Pesa keys are missing. Add MPESA_* variables to <code>.env.local</code>.
              </p>
            )}
            {error && <p className="dash-modal-error">{error}</p>}
            <div className="dash-modal-actions">
              <button
                type="button"
                className="dash-modal-btn dash-modal-btn--ghost"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="dash-modal-btn dash-modal-btn--primary"
                disabled={submitting || !mpesaConfigured}
              >
                {submitting ? "Sending STK push…" : "Pay with M-Pesa"}
              </button>
            </div>
          </form>
        ) : (
          <form
            className="dash-modal-body"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              const amount = Number(withdrawAmount);
              if (!Number.isFinite(amount) || amount <= 0) {
                setError("Enter a valid amount");
                return;
              }
              setSubmitting(true);
              try {
                await onWithdraw(amount);
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <label className="dash-field">
              <span>Amount (USD)</span>
              <input
                name="amount"
                type="number"
                min="1"
                step="1"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                required
                disabled={submitting}
              />
            </label>
            <p className="dash-modal-note">
              Withdrawals are taken from your Real USD balance only.
            </p>
            {error && <p className="dash-modal-error">{error}</p>}
            <div className="dash-modal-actions">
              <button
                type="button"
                className="dash-modal-btn dash-modal-btn--ghost"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button type="submit" className="dash-modal-btn dash-modal-btn--primary" disabled={submitting}>
                {submitting ? "Processing…" : "Withdraw"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
