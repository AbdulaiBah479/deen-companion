package com.abdulaibah.deen.alarms;

import java.time.*;

enum Routine {
    MORNING("Morning adhkar", "Take a moment for morning remembrance.", "duas", 7, 0),
    EVENING("Evening adhkar", "Make time for evening remembrance.", "duas", 17, 30),
    QURAN("Read Quran", "Continue your reading today.", "quran", 8, 0),
    HADITH("Read a hadith", "Read and reflect on a hadith.", "hadith", 13, 30),
    KAHF("Surah Al-Kahf", "Read Surah Al-Kahf this Friday.", "quran/18", 9, 0, 5),
    FAST("Fasting preparation", "Plan ahead if you intend to fast tomorrow.", "calendar", 19, 0, 3, 7),
    CHARITY("Friday giving", "Review your giving or choose a cause.", "donate", 14, 0, 5),
    DHIKR("Dhikr", "Open your dhikr counter.", "dhikr", 11, 0),
    MEMORIZE("Memorization", "Review the verses you are learning.", "hifz", 16, 30),
    STUDY("Learning", "Continue your next lesson.", "learn", 18, 30),
    JOURNAL("Reflection", "Take a moment to reflect on today.", "journal", 21, 0),
    HABITS("Habit check-in", "Check in on your daily habits.", "habits", 20, 0),
    GOALS("Weekly goals", "Review your goals for the coming week.", "goals", 18, 0, 7),
    RECITE("Recitation practice","recite", 8),
    LISTEN("Listen mode","listen", 9),
    TAFSIR("Tafsir study","tafsir", 10),
    JOURNEY("Verse Journey","journey", 8),
    IDENTIFY("Quran Identifier","identify", 15),
    SEARCH("Search Quran and hadith","search", 9),
    NAMES("99 Names","names", 10),
    COMPANION("AI companion","companion", 15),
    CALENDAR("Islamic calendar","calendar", 7),
    QUIZ("Daily quiz","quiz", 13),
    FLASHCARDS("Flashcards","flashcards", 14),
    BASIC("Islam basics","basics", 10),
    STORIES("Stories","stories", 19),
    HERITAGE("Great Muslims","heritage", 17),
    LECTURES("Lectures","lectures", 17),
    BOOKS("Books","books", 20),
    GUIDES("Hajj, Umrah and Seerah","guides", 18),
    LIBRARY("Library","library", 17),
    GAMES("Games","games", 16),
    FAMILY("Family circle","circle", 19),
    REELS("Islamic reels","reels", 18),
    CREATE("Create a reel","reels/create", 16),
    SERMON("Khutbah", "Prepare for Friday.", "khutbah", 18, 30, 4),
    PRAYER("Prayer tracker","prayer", 20),
    RITUALS("Rituals and special prayers","rituals", 14),
    QADA("Make-up prayers and fasts","qada", 19),
    RUQYAH("Ruqyah","ruqyah", 20),
    RAMADAN("Ramadan tracker","ramadan", 18),
    MOSQUES("Find a mosque","mosques", 11),
    QIBLA("Qibla finder","qibla", 12),
    ZAKAT("Zakat calculator","zakat", 14),
    GIVING("Fitr, fidya and kaffarah","giving", 15),
    DONATE("Sadaqah journal","donate", 19),
    BABY("Baby names","baby-names", 13),
    HALAL("Halal ingredient guide","halal", 12),
    CONVERT("Hijri converter","converter", 9),
    SUPPORT("Support Deen","support", 14),
    SPONSOR("Sponsorship","sponsor", 14),
    SETTINGS("Settings","settings", 15),
    REPORT("Report a problem","report", 15);

    final String title, body, path;
    final int time;
    final int[] days;
    Routine(String title,String path,int hour) {
        this(title,"Your reminder from Deen Companion.",path,hour,0);
    }
    Routine(String title,String body,String path,int hour,int minute,int... days) {
        this.title=title; this.body=body; this.path=path;
        this.time=hour*60+minute; this.days=days;
    }
    String key(){return "routine."+name();}
    String cadence(){
        if(days.length==0)return "Daily";
        if(days.length==2)return "Sunday and Wednesday";
        return DayOfWeek.of(days[0]).getDisplayName(java.time.format.TextStyle.FULL,java.util.Locale.ENGLISH);
    }
    boolean includes(LocalDate day){
        if(days.length==0)return true;
        for(int n:days) if(day.getDayOfWeek().getValue()==n)return true;
        return false;
    }
    long next(long now,ZoneId zone,int minute){
        LocalDate date=Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        for(int i=0;i<=7;i++){
            LocalDate day=date.plusDays(i);
            if(!includes(day))continue;
            long at=day.atTime(minute/60,minute%60).atZone(zone).toInstant().toEpochMilli();
            if(at>now)return at;
        }
        throw new IllegalStateException("No next date");
    }
}
