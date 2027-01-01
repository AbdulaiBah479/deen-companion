package com.abdulaibah.deen.alarms;

import com.batoulapps.adhan.*;
import com.batoulapps.adhan.data.DateComponents;
import java.time.*;
import java.util.Date;

final class Times {
    static final String[] NAMES = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};
    static final CalculationMethod[] METHODS = {
        CalculationMethod.MUSLIM_WORLD_LEAGUE, CalculationMethod.NORTH_AMERICA,
        CalculationMethod.EGYPTIAN, CalculationMethod.KARACHI, CalculationMethod.UMM_AL_QURA,
        CalculationMethod.MOON_SIGHTING_COMMITTEE, CalculationMethod.KUWAIT, CalculationMethod.QATAR
    };
    static final String[] LABELS = {"Muslim World League", "North America (ISNA)", "Egyptian", "Karachi", "Umm al-Qura", "Moonsighting Committee", "Kuwait", "Qatar"};
    final double lat, lon;
    final int method;
    Times(String a, String b, int m) {
        lat = Double.parseDouble(a.trim());
        lon = Double.parseDouble(b.trim());
        if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new IllegalArgumentException();
        method = m;
    }
    Date[] day(LocalDate date) {
        PrayerTimes t = new PrayerTimes(new Coordinates(lat,lon),
            new DateComponents(date.getYear(),date.getMonthValue(),date.getDayOfMonth()),
            METHODS[method].getParameters());
        Date[] values=new Date[]{t.fajr,t.dhuhr,t.asr,t.maghrib,t.isha};
        // The library rounds seconds but retains the current millisecond fraction.
        // Normalize it so recomputing a just-fired prayer can't schedule it twice.
        for(Date value:values) if(value!=null)value.setTime(value.getTime()/60000*60000);
        return values;
    }
    // Keep one future alarm per enabled prayer. Recompute from the actual date after each alarm.
    long[] next(long now, ZoneId zone, int[] modes, int lead) {
        long[] result = new long[10];
        LocalDate today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        for (int d=0; d<3; d++) {
            Date[] times = day(today.plusDays(d));
            for (int i=0; i<5; i++) {
                if (modes[i]==0 || times[i]==null) continue;
                long at=times[i].getTime(), early=at-lead*60000L;
                if (at>now && result[i]==0) result[i]=at;
                if (lead>0 && early>now && result[5+i]==0) result[5+i]=early;
            }
        }
        return result;
    }
}
