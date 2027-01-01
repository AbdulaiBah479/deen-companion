package com.abdulaibah.deen.alarms;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;

public final class Player extends Service {
    MediaPlayer player;
    AudioFocusRequest focus;
    @Override public IBinder onBind(Intent i){return null;}
    @Override public int onStartCommand(Intent i,int flags,int id) {
        if(i==null || "stop".equals(i.getAction())) {stopSelf();return START_NOT_STICKY;}
        String name=i.getStringExtra("name");
        NotificationChannel channel=new NotificationChannel("adhan","Adhan playback",NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null,null);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,Player.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(this,"adhan").setSmallIcon(R.drawable.prayer)
            .setContentTitle(name).setContentText("Deen Companion").setContentIntent(Alarm.home(this))
            .setCategory(Notification.CATEGORY_ALARM).setOngoing(true)
            .addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Stop adhan",stop).build()).build();
        startForeground(77,n);
        release();
        try {
            SharedPreferences prefs=Alarm.prefs(this);
            int voice=prefs.getInt("voice",0);
            int file=new int[]{R.raw.aaqib,R.raw.beautiful,R.raw.azan}[voice];
            AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(attrs).setOnAudioFocusChangeListener(change->{if(change<0)stopSelf();}).build();
            if(getSystemService(AudioManager.class).requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
                throw new IllegalStateException();
            player=MediaPlayer.create(this,file,attrs,0);
            if(player==null) throw new IllegalStateException();
            player.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
            float volume=prefs.getInt("volume",60)/100f;
            player.setVolume(volume,volume);
            player.setOnCompletionListener(mp->stopSelf());
            player.setOnErrorListener((mp,what,extra)->{stopSelf();return true;});
            player.start();
        } catch(RuntimeException e) {
            Alarm.notify(this,20,name,"Audio unavailable. Check the alarm volume and try again.");
            stopSelf();
        }
        return START_NOT_STICKY;
    }
    void release() {
        if(player!=null){player.release();player=null;}
        if(focus!=null){getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);focus=null;}
    }
    @Override public void onDestroy(){release();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
}
