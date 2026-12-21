import { ProgramView } from '@/components/ProgramView';
import { loadCalendar } from '@/lib/loadCalendar';

export default function ProgramPage() {
  const { data, source } = loadCalendar();
  return <ProgramView calendar={data} source={source} />;
}
