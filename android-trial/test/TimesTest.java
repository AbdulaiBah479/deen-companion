package com.abdulaibah.deen.alarms;

import java.time.*;
import java.util.*;
public class TimesTest {
    public static void main(String[] args) {
        assert Site.internal(Site.ROOT+"/dashboard");
        String page=Site.ROOT+"/qibla";
        for(int i=0;i<5;i++)assert Site.location(Site.ROOT,page,true,true)==Site.Location.ALLOW;
        assert Site.location(Site.ROOT,page,true,false)==Site.Location.ASK;
        assert Site.location(Site.ROOT,page,false,true)==Site.Location.DENY;
        assert Site.location("https://example.org",page,true,true)==Site.Location.DENY;
        assert Site.location(Site.ROOT,"https://example.org",true,true)==Site.Location.DENY;
        for(Routine r:Routine.values())assert Site.internal(Site.ROOT+"/"+r.path);
        for(String link:new String[]{Site.ROOT+".example.org",Site.ROOT+"@example.org",Site.ROOT+":444","http://deen-companion-six.vercel.app","javascript:alert(1)","file:///","intent://",null})assert !Site.internal(link);
        ZoneId london=ZoneId.of("Europe/London");
        for(Routine r:Routine.values()){
            for(int i=0;i<366;i++){
                LocalDate day=LocalDate.of(2027,1,1).plusDays(i);
                long now=day.atStartOfDay(london).toInstant().toEpochMilli();
                long at=r.next(now,london,r.time);
                ZonedDateTime local=Instant.ofEpochMilli(at).atZone(london);
                assert local.toLocalDate().equals(day)==r.includes(day);
                assert local.toLocalTime().toSecondOfDay()==r.time*60;
                assert r.next(at,london,r.time)>at;
            }
        }
        assert Routine.FAST.includes(LocalDate.of(2027,1,3));
        assert !Routine.FAST.includes(LocalDate.of(2027,1,4));
        assert Routine.CHARITY.includes(LocalDate.of(2027,1,1));
        assert !Routine.CHARITY.includes(LocalDate.of(2027,1,2));
        int[] modes={2,1,0,1,2};
        String[][] cities={{"51.5074","-0.1278","Europe/London"},{"8.4844","-13.2344","Africa/Freetown"},{"-6.2088","106.8456","Asia/Jakarta"},{"21.4225","39.8262","Asia/Riyadh"},{"40.7128","-74.006","America/New_York"}};
        for(String[] city:cities) {
            ZoneId zone=ZoneId.of(city[2]);
            for(int m=0;m<Times.METHODS.length;m++){
                Times t=new Times(city[0],city[1],m);
                for(String day:new String[]{"2026-12-23","2027-03-28","2027-06-21","2027-10-31"}){
                    LocalDate d=LocalDate.parse(day);
                    long now=d.atStartOfDay(zone).toInstant().toEpochMilli();
                    Date[] dates=t.day(d);
                    long[] next=t.next(now,zone,modes,10);
                    for(int i=0;i<5;i++){
                        if(i==2){assert next[i]==0&&next[i+5]==0;continue;}
                        assert next[i]==dates[i].getTime():city[2]+" "+day+" "+i;
                        assert next[i]-next[i+5]==600000;
                    }
                    long[] after=t.next(dates[4].getTime(),zone,modes,0);
                    for(int i=0;i<5;i++){
                        assert after[i+5]==0;
                        if(i!=2)assert after[i]>dates[4].getTime();
                    }
                    if(m==0 || m==1) {
                        System.out.print(city[0]+","+city[1]+","+city[2]+","+m+","+day);
                        for(Date date:dates) System.out.print(","+date.getTime());
                        System.out.println();
                    }
                }
            }
        }
        try{new Times("NaN","0",0);throw new AssertionError();}catch(IllegalArgumentException expected){}
    }
}
