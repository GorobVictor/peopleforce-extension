/** Only classify recognizable leave types; keep other PeopleForce types neutral. */
export function absenceKind(type: string): 'sick' | 'vacation' | 'other' {
  const name = type.trim().toLocaleLowerCase('uk');
  if (name.includes('лікарнян') || /\bsick\b/.test(name)) return 'sick';
  if (name.includes('відпустк') || /\b(vacation|annual leave)\b/.test(name)) return 'vacation';
  return 'other';
}
