const STEPS = [
  ["Describe the problem", "One sentence is enough. Add a landmark so the spot is easy to find."],
  ["Check the letter", "You get the responsible authority and a draft in English and Bengali."],
  ["Send and track", "Nothing is emailed until you confirm. Keep the tracking ID to check progress."],
];
const DEPTS = [
  ["Streetlight", "KMC Lighting", "Pole number or nearest landmark"],
  ["Garbage", "KMC Solid Waste Management", "Ward number, if you know it"],
  ["Waterlogging or drain", "KMC Drainage", "Which road, and for how long"],
  ["Drinking water", "KMC Water Supply", "Time of day the supply fails"],
  ["Power supply", "CESC Limited", "Your consumer number"],
  ["Pothole or road", "KMC Roads", "Nearest crossing"],
  ["Noise", "Kolkata Police", "Time and source of the noise"],
  ["Stray animals", "KMC Animal Resource Development", "Location and number of animals"],
  ["Illegal construction", "KMC Building", "Full address and what is being built"],
  ["Mosquitoes or health hazard", "KMC Health", "Stagnant water or dumping nearby"],
];
const FAQ = [
  ["Do I need an account?", "No. There is no sign-in."],
  ["Who can see my complaint?", "Anyone with the tracking ID can see its public progress record. Only the device that drafted it can send or update it."],
  ["Where do department replies go?", "To your own email inbox. Mark the progress here when you hear back."],
  ["What if I clear my browser data?", "You can still view progress with the tracking ID, but you can no longer send or update that complaint."],
];

export default function InfoSections() {
  return (
    <>
      <section id="how" className="info">
        <h2>How it works</h2>
        <ol className="how">
          {STEPS.map(([t, d]) => <li key={t}><strong>{t}</strong><p>{d}</p></li>)}
        </ol>
      </section>
      <section id="departments" className="info">
        <h2>Who handles what</h2>
        <p className="hint">Include the detail listed under each problem.</p>
        <ul className="depts">
          {DEPTS.map(([t, who, tip]) => <li key={t}><strong>{t}</strong><span>{who}</span><small>{tip}</small></li>)}
        </ul>
      </section>
      <section id="faq" className="info">
        <h2>Questions</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>
    </>
  );
}
