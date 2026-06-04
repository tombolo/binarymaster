"use client";

type DashModalProps = {
  type: "deposit" | "withdraw";
  onClose: () => void;
  onSubmit: (amount: number) => void;
};

export function DashModal({ type, onClose, onSubmit }: DashModalProps) {
  const title = type === "deposit" ? "Deposit funds" : "Withdraw funds";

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
        <form
          className="dash-modal-body"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const amount = Number(data.get("amount"));
            if (amount > 0) onSubmit(amount);
          }}
        >
          <label className="dash-field">
            <span>Amount (USD)</span>
            <input name="amount" type="number" min="1" step="1" defaultValue="100" required />
          </label>
          <p className="dash-modal-note">
            {type === "deposit"
              ? "Deposits are credited to your Real USD account. Switch to Real in the account menu to trade with deposited funds."
              : "Withdrawals are taken from your Real USD balance only."}
          </p>
          <div className="dash-modal-actions">
            <button type="button" className="dash-modal-btn dash-modal-btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="dash-modal-btn dash-modal-btn--primary">
              {type === "deposit" ? "Deposit" : "Withdraw"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
