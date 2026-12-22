/**
 * 料金JSONに記録済みの公式お得情報だけを表示用に取り出す。
 * pricing-data.json は改変しない。未確認の割引・期限は作らない。
 */

const INTERNAL_CAMPAIGN_NOTE = /（試算には使わない）|\(試算には使わない\)/g;

export function displayCampaignText(campaign) {
  return String(campaign || '')
    .replace(INTERNAL_CAMPAIGN_NOTE, '')
    .trim();
}

export function planOffers(plan) {
  if (!plan) return [];
  const offers = [];
  const campaign = displayCampaignText(plan.campaign);
  if (campaign) {
    offers.push({ kind: 'campaign', text: campaign, source: 'campaign' });
  }
  const trial = typeof plan.freeTrial === 'string' ? plan.freeTrial.trim() : '';
  if (trial) {
    const redundantWithCampaign = Boolean(campaign) && /キャンペーン/.test(trial);
    if (!redundantWithCampaign) {
      offers.push({ kind: 'trial', text: trial, source: 'freeTrial' });
    }
  }
  if (plan.freePlan) {
    offers.push({ kind: 'free', text: '無料プランあり', source: 'freePlan' });
  }
  return offers;
}

export function offerBadgesHtml(plan, esc) {
  const offers = planOffers(plan);
  if (!offers.length) return '';
  const items = offers
    .map((offer) => `<li class="offer-badge offer-badge--${offer.kind}">${esc(offer.text)}</li>`)
    .join('');
  const note = offers.some((offer) => offer.kind === 'campaign')
    ? '<p class="offer-note">公式記載のキャンペーンです。試算には使っていません。</p>'
    : '';
  return `<ul class="offer-badges" aria-label="公式の無料・割引情報">${items}</ul>${note}`;
}

export function groupPlansByService(plans) {
  const groups = [];
  const map = new Map();
  for (const plan of plans || []) {
    if (!plan || !plan.serviceId) continue;
    if (!map.has(plan.serviceId)) {
      const group = { serviceId: plan.serviceId, name: plan.name, plans: [] };
      map.set(plan.serviceId, group);
      groups.push(group);
    }
    map.get(plan.serviceId).plans.push(plan);
  }
  return groups;
}
