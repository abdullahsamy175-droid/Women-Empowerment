// A dismissible message: { text, error }.
export default function Banner({ msg, onClose }) {
  if (!msg) return null;
  return (
    <p className={msg.error ? 'banner error' : 'banner'} role={msg.error ? 'alert' : 'status'}>
      {msg.text}
      {onClose && <button onClick={onClose} aria-label="Dismiss">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>}
    </p>
  );
}
