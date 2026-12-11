// Decide after accepting a command, without looking at the target tile.
export function maybeHesitate(campaign, field, random = Math.random) {
  if (field.hesitated || campaign.commands < 2 ||
      campaign.commands - (campaign.lastHesitation ?? -Infinity) < 7 ||
      random() >= 0.10) return false;
  field.hesitated = true;
  campaign.lastHesitation = campaign.commands;
  return true;
}
