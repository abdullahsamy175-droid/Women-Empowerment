import { useEffect, useState } from 'react';

// A button that asks "are you sure?" inside the page instead of a browser pop-up
// (some browsers, like embedded preview panes, silently cancel confirm()).
// First click shows the question with Yes / Keep; it resets itself after a few seconds.
export default function ConfirmButton({ children, question, yes = 'Yes', className = 'btn ghost sm', onConfirm }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 6000);
    return () => clearTimeout(t);
  }, [asking]);

  if (!asking) return <button type="button" className={className} onClick={() => setAsking(true)}>{children}</button>;
  return (
    <span className="confirm" role="group" aria-label={question}>
      <span className="confirm-q">{question}</span>
      <button type="button" className="btn sm danger-solid" onClick={() => { setAsking(false); onConfirm(); }}>{yes}</button>
      <button type="button" className="btn ghost sm" onClick={() => setAsking(false)}>Keep</button>
    </span>
  );
}
