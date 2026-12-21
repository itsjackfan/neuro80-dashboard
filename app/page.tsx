import { TodayView } from '@/components/TodayView';
import { loadCalendar } from '@/lib/loadCalendar';

export default function HomePage() {
  const { data } = loadCalendar();
  return <TodayView calendar={data} />;
}
