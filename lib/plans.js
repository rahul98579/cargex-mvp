// Subscription plans and indicative label price tiers.
// All figures are placeholders for the demo; edit them here.
const PLANS = {
  starter: { id: 'starter', name: 'Starter', monthly: 149, users: 5, activeLabels: 50, history: '90 days' },
  growth: { id: 'growth', name: 'Growth', monthly: 499, users: 25, activeLabels: 500, history: '12 months' },
  enterprise: { id: 'enterprise', name: 'Enterprise', monthly: null, users: null, activeLabels: null, history: 'Custom' },
};

const LABEL_TIERS = [
  { min: 1, label: '1 – 999', price: 14.9 },
  { min: 1000, label: '1,000 – 9,999', price: 11.5 },
  { min: 10000, label: '10,000 – 99,999', price: 8.9 },
  { min: 100000, label: '100,000+', price: 6.4 },
];

function labelPrice(qty) {
  let p = LABEL_TIERS[0].price;
  for (const t of LABEL_TIERS) if (qty >= t.min) p = t.price;
  return p;
}

module.exports = { PLANS, LABEL_TIERS, labelPrice };
