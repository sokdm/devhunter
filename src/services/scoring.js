const DIMENSIONS = [
  ['businessInfoVerified', 15, 'Business information is verified'],
  ['hasWebsite', 10, 'Has an official website to evaluate'],
  ['websiteIssuesVerified', 20, 'Specific website issues are verified'],
  ['serviceRelevance', 20, 'A relevant DevHunter service is identified'],
  ['hasPublicContact', 15, 'A public business contact channel is available'],
  ['researchConfidence', 20, 'Research has sufficient evidence and confidence']
];
function scoreLead(facts = {}) {
  let score = 0; const explanation = [];
  for (const [key, weight, reason] of DIMENSIONS) {
    const raw = facts[key];
    const proportion = typeof raw === 'boolean' ? (raw ? 1 : 0) : Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0;
    const points = Math.round(weight * proportion); score += points;
    explanation.push({ factor: key, points, maxPoints: weight, reason, evidence: facts.evidence?.[key] || null });
  }
  return { score, explanation, methodology: 'Weighted verified factors; 0–100. Missing evidence earns zero points.' };
}
module.exports = { scoreLead };
