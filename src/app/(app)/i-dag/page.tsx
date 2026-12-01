import { DateTime } from "luxon";
import { loadCare } from "@/actions/care";
import { listEvents } from "@/actions/events";
import { getShopping } from "@/actions/shopping";
import { listTasks } from "@/actions/tasks";
import { getWeather } from "@/actions/weather";
import { HouseSummaryCard } from "@/components/huset/public";
import { TodayView } from "@/components/today/TodayView";
import { RampenisseCard } from "@/components/today/RampenisseCard";
import { loadChristmasTheme } from "@/actions/theme";
import { christmasGreeting, rampenisseTip } from "@/lib/christmas/rampenisse";
import { ChristmasBanner } from "@/components/today/ChristmasBanner";
import { christmasThemeActive } from "@/lib/season";
import { osloDate, osloToday } from "@/lib/calendar/dates";
import { loadFamilyUi } from "@/lib/familyUi";
import { loadHouseSummary } from "@/lib/huset/public";
import { requireFamily } from "@/lib/session";
import { TIME_ZONE } from "@/lib/time";

export const metadata = { title: "I dag – Familien" };

/** «I dag»: det man trenger før man går ut døra – hvem skal hvor, hva må huskes, været og handlelisten. */
export default async function TodayPage() {
  const session = await requireFamily();
  const today = osloToday();
  const tomorrow = osloDate(today).plus({ days: 1 }).toISODate()!;
  const [{ members, categories }, events, tasks, shopping, weather, care, house, christmas] = await Promise.all([
    loadFamilyUi(session),
    listEvents({ start: osloDate(today).toUTC().toISO()!, end: osloDate(today).plus({ days: 2 }).toUTC().toISO()! }),
    listTasks(),
    getShopping(),
    getWeather().catch(() => null),
    loadCare(),
    loadHouseSummary(),
    loadChristmasTheme(),
  ]);
  const showChristmas = christmasThemeActive(christmas);
  const tip = showChristmas ? rampenisseTip() : null;

  return (
    <TodayView
      today={today}
      tomorrow={tomorrow}
      nowHour={DateTime.now().setZone(TIME_ZONE).hour}
      members={members}
      categories={categories.event}
      events={events}
      tasks={tasks.filter((t) => t.status !== "done" && t.dueDate && t.dueDate <= tomorrow)}
      shopping={shopping.items.filter((i) => !i.checked).map((i) => (i.quantity ? `${i.name} (${i.quantity})` : i.name))}
      weather={weather?.forecast ?? null}
      care={care}
      house={house ? <HouseSummaryCard summary={house} /> : null}
      christmas={
        showChristmas ? (
          <>
            <ChristmasBanner text={christmasGreeting()} />
            {tip && <RampenisseCard day={tip.day} text={tip.text} />}
          </>
        ) : null
      }
    />
  );
}
