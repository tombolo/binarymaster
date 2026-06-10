"use client";

import { useEffect, useMemo, useState } from "react";

import {
  minDepositKes,
  minDepositLabel,
  minWithdrawalKes,
  minWithdrawalLabel,
} from "@/lib/account/constants";
import { formatMpesaPhoneDisplay } from "@/lib/mpesa/phone";

export type MpesaDepositInput = {
  amountKes: number;
};

export type MpesaDepositResult =
  | { ok: true; amountUsd: number; customerMessage: string }
  | { ok: false; error: string };

export type WithdrawInput = {
  amountKes: number;
};

export type WithdrawResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

type DashModalProps = {
  type: "deposit" | "withdraw";
  onClose: () => void;
  onWithdraw: (input: WithdrawInput) => Promise<WithdrawResult>;
  onMpesaDeposit: (input: MpesaDepositInput) => Promise<MpesaDepositResult>;
  mpesaConfigured?: boolean;
  mpesaEnv?: "sandbox" | "production";
  kesPerUsd?: number;
  /** M-Pesa number from account registration (254XXXXXXXXX) */
  mpesaPhone?: string | null;
};

export function DashModal({
  type,
  onClose,
  onWithdraw,
  onMpesaDeposit,
  mpesaConfigured = true,
  mpesaEnv = "production",
  kesPerUsd = 130,
  mpesaPhone = null,
}: DashModalProps) {
  const [amountKes, setAmountKes] = useState(() => String(minDepositKes(kesPerUsd)));
  const [withdrawAmountKes, setWithdrawAmountKes] = useState(() =>
    String(minWithdrawalKes(kesPerUsd)),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [withdrawPhase, setWithdrawPhase] = useState<"form" | "loading" | "success">("form");
  const [closing, setClosing] = useState(false);

  const title = type === "deposit" ? "Deposit via M-Pesa" : "Withdraw funds";

  const phoneDisplay = mpesaPhone ? formatMpesaPhoneDisplay(mpesaPhone) : "";

  const estimatedUsd = useMemo(() => {
    const kes = Number(amountKes);
    if (!Number.isFinite(kes) || kes <= 0) return null;
    return Math.round((kes / kesPerUsd) * 100) / 100;
  }, [amountKes, kesPerUsd]);

  const minWithdrawKesAmount = useMemo(() => minWithdrawalKes(kesPerUsd), [kesPerUsd]);
  const minWithdrawHint = useMemo(() => minWithdrawalLabel(kesPerUsd), [kesPerUsd]);

  const withdrawEstimatedUsd = useMemo(() => {
    const kes = Number(withdrawAmountKes);
    if (!Number.isFinite(kes) || kes <= 0) return null;
    return Math.round((kes / kesPerUsd) * 100) / 100;
  }, [withdrawAmountKes, kesPerUsd]);

  const minDepositKesAmount = useMemo(() => minDepositKes(kesPerUsd), [kesPerUsd]);
  const minDepositHint = useMemo(() => minDepositLabel(kesPerUsd), [kesPerUsd]);

  useEffect(() => {
    setError(null);
    setSuccess(null);
    setWithdrawPhase("form");
    setClosing(false);
  }, [type]);

  useEffect(() => {
    if (type !== "deposit" || !success) return;
    const timer = window.setTimeout(() => onClose(), 2500);
    return () => window.clearTimeout(timer);
  }, [type, success, onClose]);

  useEffect(() => {
    if (type !== "withdraw" || withdrawPhase !== "success") return;
    const fadeTimer = window.setTimeout(() => setClosing(true), 1800);
    return () => window.clearTimeout(fadeTimer);
  }, [type, withdrawPhase]);

  useEffect(() => {
    if (!closing) return;
    const closeTimer = window.setTimeout(() => onClose(), 420);
    return () => window.clearTimeout(closeTimer);
  }, [closing, onClose]);

  const withdrawBusy = withdrawPhase === "loading" || withdrawPhase === "success";
  const modalBusy = submitting || withdrawBusy;

  const handleBackdropClose = () => {
    if (modalBusy || closing) return;
    onClose();
  };

  return (
    <div
      className={`dash-modal-backdrop${closing ? " is-closing" : ""}`}
      onClick={handleBackdropClose}
      role="presentation"
    >
      <div
        className={`dash-modal${closing ? " is-closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dash-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dash-modal-head">
          <h2 id="dash-modal-title">{title}</h2>
          <button
            type="button"
            className="dash-modal-close"
            aria-label="Close"
            onClick={handleBackdropClose}
            disabled={modalBusy || closing}
          >
            ×
          </button>
        </div>

        {type === "deposit" ? (
          <form
            className="dash-modal-body"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              setSuccess(null);
              const kes = Math.round(Number(amountKes));
              if (!mpesaPhone) {
                setError("No M-Pesa number on your account. Contact support to update your registered number.");
                return;
              }
              if (!Number.isFinite(kes) || kes < minDepositKesAmount) {
                setError(`Minimum deposit is ${minDepositHint}.`);
                return;
              }
              if (!mpesaConfigured) {
                setError("M-Pesa is not configured on the server yet.");
                return;
              }
              setSubmitting(true);
              try {
                const result = await onMpesaDeposit({ amountKes: kes });
                if (result.ok) {
                  setSuccess(
                    result.customerMessage ||
                      `$${result.amountUsd.toFixed(2)} has been added to your Real USD balance.`,
                  );
                } else {
                  setError(result.error);
                }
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
                value={phoneDisplay}
                readOnly
                disabled
                aria-readonly="true"
              />
              <small className="dash-modal-field-hint">
                From your account registration. This number cannot be changed here.
              </small>
            </label>
            <label className="dash-field">
              <span>Amount (KES)</span>
              <input
                name="amountKes"
                type="number"
                min={minDepositKesAmount}
                step="1"
                value={amountKes}
                onChange={(e) => setAmountKes(e.target.value)}
                required
                disabled={submitting}
              />
              <small className="dash-modal-field-hint">
                Minimum deposit: {minDepositHint}
              </small>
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
            {submitting && (
              <p className="dash-modal-status" role="status">
                STK push sent. Complete the M-Pesa prompt on your phone — waiting for confirmation…
              </p>
            )}
            {success && (
              <p className="dash-modal-success" role="status">
                {success}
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
                {success ? "Close" : "Cancel"}
              </button>
              <button
                type="submit"
                className="dash-modal-btn dash-modal-btn--primary"
                disabled={submitting || !mpesaConfigured || Boolean(success) || !mpesaPhone}
              >
                {submitting ? "Waiting for M-Pesa…" : "Pay with M-Pesa"}
              </button>
            </div>
          </form>
        ) : (
          <form
            className="dash-modal-body"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              setSuccess(null);
              const kes = Math.round(Number(withdrawAmountKes));
              if (!Number.isFinite(kes) || kes < minWithdrawKesAmount) {
                setError(`Minimum withdrawal is ${minWithdrawHint}`);
                return;
              }
              setWithdrawPhase("loading");
              try {
                const result = await onWithdraw({ amountKes: kes });
                if (result.ok) {
                  setSuccess(result.message);
                  setWithdrawPhase("success");
                } else {
                  setError(result.error);
                  setWithdrawPhase("form");
                }
              } catch {
                setError("Something went wrong. Try again.");
                setWithdrawPhase("form");
              }
            }}
          >
            {withdrawPhase === "loading" && (
              <div className="dash-withdraw-status" role="status" aria-live="polite">
                <div className="dash-withdraw-spinner" aria-hidden>
                  <span className="dash-withdraw-spinner-ring" />
                  <span className="dash-withdraw-spinner-core" />
                </div>
                <p className="dash-withdraw-status-title">Processing withdrawal</p>
                <p className="dash-withdraw-status-text">
                  Submitting your request — this only takes a moment.
                </p>
              </div>
            )}

            {withdrawPhase === "success" && (
              <div className="dash-withdraw-status dash-withdraw-status--success" role="status" aria-live="polite">
                <svg
                  className="dash-withdraw-check"
                  viewBox="0 0 52 52"
                  aria-hidden
                >
                  <circle className="dash-withdraw-check-circle" cx="26" cy="26" r="25" />
                  <path
                    className="dash-withdraw-check-mark"
                    d="M14.5 27.5l7.5 7.5 16-17"
                  />
                </svg>
                <p className="dash-withdraw-status-title">Withdrawal submitted</p>
                {success && <p className="dash-withdraw-status-text">{success}</p>}
              </div>
            )}

            {withdrawPhase === "form" && (
              <>
                <label className="dash-field">
                  <span>M-Pesa phone number</span>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phoneDisplay}
                    readOnly
                    disabled
                    aria-readonly="true"
                  />
                  <small className="dash-modal-field-hint">
                    Withdrawal will be sent to this M-Pesa number.
                  </small>
                </label>
                <label className="dash-field">
                  <span>Amount (KES)</span>
                  <input
                    name="amountKes"
                    type="number"
                    min={minWithdrawKesAmount}
                    step="1"
                    value={withdrawAmountKes}
                    onChange={(e) => setWithdrawAmountKes(e.target.value)}
                    required
                  />
                  <small className="dash-modal-field-hint">
                    Minimum withdrawal: {minWithdrawHint}
                  </small>
                </label>
                {withdrawEstimatedUsd != null && (
                  <p className="dash-modal-estimate">
                    ≈ <strong>${withdrawEstimatedUsd.toFixed(2)} USD</strong> deducted from Real
                    balance
                    <span className="dash-modal-estimate-muted">
                      {" "}
                      (rate: {kesPerUsd} KES / USD)
                    </span>
                  </p>
                )}
                <p className="dash-modal-note">
                  Withdrawals require admin approval before being sent to your M-Pesa number. The
                  equivalent USD amount is deducted from your Real balance when you submit.
                </p>
                {error && <p className="dash-modal-error">{error}</p>}
                <div className="dash-modal-actions">
                  <button
                    type="button"
                    className="dash-modal-btn dash-modal-btn--ghost"
                    onClick={onClose}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="dash-modal-btn dash-modal-btn--primary">
                    Withdraw to M-Pesa
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
