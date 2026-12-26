// Prints upcoming challenges so you can check them: npm run preview-days -- 14
import { dayNumber, dayId, questionsForDay } from '../public/js/core/daily.js';
import { BANK } from '../public/js/data/index.js';
const today = dayNumber();
for (let day = today; day < today + Number(process.argv[2] ?? 7); day++) {
  console.log(`\n#${day}  ${dayId(day)}`);
  for (const q of questionsForDay(BANK, day)) console.log(`  ${q.level}  ${q.prompt}  [gem: ${q.answers[q.gemIndex].name}]`);
}
