package com.abdulaibah.deen.alarms;

import android.app.*;
import android.content.*;
import java.time.ZoneId;

// Optional notifications are separate from the exact prayer alarms and never start audio.
public final class RoutineReceiver extends BroadcastReceiver {
    static final String CHANNEL="daily-practice";
    static PendingIntent event(Context c,Routine r,long at) {
        Intent i=new Intent(c,RoutineReceiver.class).setAction(r.key()).putExtra("at",at);
        return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void schedule(Context c,Routine r) {
        AlarmManager am=c.getSystemService(AlarmManager.class);
        SharedPreferences prefs=Alarm.prefs(c);
        if(!prefs.getBoolean(r.key(),false)||!Alarm.notices(c)){
            am.cancel(event(c,r,0));
            c.getSystemService(NotificationManager.class).cancel(r.key(),1);
            return;
        }
        int minute=prefs.getInt(r.key()+".minute",r.time);
        long at=r.next(System.currentTimeMillis(),ZoneId.systemDefault(),minute);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,event(c,r,at));
    }
    static void restore(Context c){
        for(Routine r:Routine.values())schedule(c,r);
    }
    @Override public void onReceive(Context c, Intent i) {
        for(Routine r:Routine.values())if(r.key().equals(i.getAction())){
            long at=i.getLongExtra("at",0);
            long delay=System.currentTimeMillis()-at;
            SharedPreferences prefs=Alarm.prefs(c);
            if(!prefs.getBoolean(r.key(),false))return;
            schedule(c,r);
            if(!Alarm.notices(c)||delay<0||delay>2*3600000L||at<=prefs.getLong(r.key()+".last",0))return;
            prefs.edit().putLong(r.key()+".last",at).apply();
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Daily practices",NotificationManager.IMPORTANCE_DEFAULT));
            Intent open=new Intent(c,Main.class).setAction(r.key()).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent link=PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_IMMUTABLE);
            nm.notify(r.key(),1,new Notification.Builder(c,CHANNEL).setContentTitle(r.title)
                .setContentText(r.body).setSmallIcon(R.drawable.prayer).setContentIntent(link)
                .setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER).build());
            return;
        }
    }
}
