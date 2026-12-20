const STEPS = [
  "Reading your message",
  "Finding the right department",
  "Writing the letter",
];

export default function Stages({ stage }) {
  return (
    <ol className="stages" role="status" aria-live="polite">
      {STEPS.map((label, i) => (
        <li key={label} className={i < stage ? "done" : i === stage ? "active" : ""}>
          <span className="dot" aria-hidden="true" />
          {label}
        </li>
      ))}
    </ol>
  );
}
