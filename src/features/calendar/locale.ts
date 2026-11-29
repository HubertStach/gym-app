import { LocaleConfig } from 'react-native-calendars';

import { pl } from '@/i18n/pl';

const c = pl.calendar;

// Polish month/day names for react-native-calendars (module side effect, imported once).
LocaleConfig.locales.pl = {
  monthNames: [...c.monthNames],
  monthNamesShort: [...c.monthNamesShort],
  dayNames: [...c.dayNames],
  dayNamesShort: [...c.dayNamesShort],
  today: pl.tabs.today,
};
LocaleConfig.defaultLocale = 'pl';
