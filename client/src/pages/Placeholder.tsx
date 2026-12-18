export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="state-box">
      <h3>{title}</h3>
      <p className="muted">This page is coming soon.</p>
    </div>
  );
}