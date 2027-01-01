package com.abdulaibah.deen.alarms;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.time.ZoneId;

public final class Alarm extends BroadcastReceiver {
    static final int TEST=10;
    static final String FIRE="com.abdulaibah.deen.alarms.FIRE";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("prayers",0); }
    static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    static boolean notices(Context c) {
        return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    static PendingIntent home(Context c) {
        return PendingIntent.getActivity(c,0,new Intent(c,Main.class).setAction("alarms"),PendingIntent.FLAG_IMMUTABLE);
    }
    static PendingIntent event(Context c,int id,long at) {
        Intent i=new Intent(c,Alarm.class).setAction(FIRE).putExtra("id",id).putExtra("at",at);
        return PendingIntent.getBroadcast(c,id,i,PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void schedule(Context c,int id,long at) {
        AlarmManager am=c.getSystemService(AlarmManager.class);
        PendingIntent pi=event(c,id,at);
        if(at<=0) am.cancel(pi);
        else am.setAlarmClock(new AlarmManager.AlarmClockInfo(at,home(c)),pi);
    }
    static void cancel(Context c) {
        for(int i=0;i<=TEST;i++) schedule(c,i,0);
        c.stopService(new Intent(c,Player.class));
    }
    static String refresh(Context c) {
        SharedPreferences p=prefs(c);
        if(!p.getBoolean("on",false)) return "Daily alarms are off.";
        if(!exact(c) || !notices(c)) {
            cancel(c);
            return "Allow notifications and exact alarms to resume.";
        }
        try {
            int[] modes=new int[5];
            for(int i=0;i<5;i++) modes[i]=p.getInt("m"+i,2);
            Times times=new Times(p.getString("lat",""),p.getString("lon",""),p.getInt("method",0));
            long[] next=times.next(System.currentTimeMillis(),ZoneId.systemDefault(),modes,p.getInt("lead",0));
            long first=Long.MAX_VALUE;
            int idx=-1;
            boolean missing=false;
            for(int i=0;i<next.length;i++) {
                schedule(c,i,next[i]);
                if(i<5 && modes[i]!=0 && next[i]==0) missing=true;
                if(next[i]>0 && next[i]<first){first=next[i];idx=i;}
            }
            if(missing) return "Some times unavailable here. Check your timetable.";
            return idx<0 ? "All prayers are off." : "Next   "+Times.NAMES[idx%5]+(idx>=5?" reminder":"")+"   "+
                new java.text.SimpleDateFormat("EEE HH:mm",java.util.Locale.getDefault()).format(new java.util.Date(first));
        } catch(RuntimeException e) {
            cancel(c);
            return "Alarms paused. Check your location and permissions.";
        }
    }
    static void notify(Context c,int id,String title,String body) {
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("reminders","Prayer reminders",NotificationManager.IMPORTANCE_HIGH));
        nm.notify(100+id,new Notification.Builder(c,"reminders").setSmallIcon(R.drawable.prayer)
            .setContentTitle(title).setContentText(body).setContentIntent(home(c)).setAutoCancel(true).build());
    }
    @Override public void onReceive(Context c, Intent intent) {
        if(!FIRE.equals(intent.getAction())) {
            RoutineReceiver.restore(c);
            refresh(c);
            return;
        }
        int id=intent.getIntExtra("id",-1);
        long at=intent.getLongExtra("at",0);
        if(id<0 || id>TEST) return;
        SharedPreferences p=prefs(c);
        if(id!=TEST) {
            if(!p.getBoolean("on",false)) return;
            refresh(c);
        }
        long delay=System.currentTimeMillis()-at;
        if(delay<0 || delay>120000 || !notices(c)) return;
        int mode=id==TEST ? 2 : p.getInt("m"+id%5,2);
        if(mode==0) return;
        String label=id==TEST?"Adhan test":Times.NAMES[id%5];
        if(id>=5 && id<TEST) notify(c,id,label+" coming up","Time to get ready for prayer.");
        else if(mode==1) notify(c,id,label,"It is time for prayer.");
        else {
            try {c.startForegroundService(new Intent(c,Player.class).putExtra("name",label));}
            catch(RuntimeException e){notify(c,id,label,"Android could not start the adhan. Open Deen Companion.");}
        }
    }
}
