const normalizeDesignation = (member) => String(member?.designation || '').trim().toLowerCase();

export const getTeamRolePriority = (member) => {
  const designation = normalizeDesignation(member);
  if (designation === 'ceo' || designation.includes('chief executive') || /\bceo\b/.test(designation)) return 1;
  if (designation.includes('founder') || designation.includes('co-founder') || designation.includes('cofounder') ||
      designation.includes('manager') || designation.includes('management') || designation.includes('director') ||
      designation.includes('head of') || designation.includes('president') || designation.includes('supervisor') ||
      designation.includes('operations')) return 2;
  if (designation.includes('developer') || designation.includes('engineer') || designation.includes('programmer') ||
      designation.includes('frontend') || designation.includes('backend') || designation.includes('full stack') ||
      designation.includes('full-stack') || designation.includes('software')) return 3;
  return 4;
};

export const sortTeamMembers = (members = []) => [...members]
  .map((member, index) => ({ member, priority: getTeamRolePriority(member), index }))
  .sort((a, b) => a.priority - b.priority || a.index - b.index)
  .map(({ member }) => member);
