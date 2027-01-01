package com.abdulaibah.deen.alarms;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import java.time.*;
import java.text.SimpleDateFormat;
import java.util.*;

public final class Main extends Activity {
    static final int TEAL=0xff09665f, INK=0xff153c38, PAPER=0xfff2f6f3, WHITE=0xffffffff;
    SharedPreferences p;
    LinearLayout column;
    TextView state, permissions, volumeText, testStatus;
    final Handler handler=new Handler(Looper.getMainLooper());
    final Runnable countdown=new Runnable(){
        public void run(){
            long seconds=(p.getLong("testAt",0)-System.currentTimeMillis()+999)/1000;
            testStatus.setVisibility(seconds>0?View.VISIBLE:View.GONE);
            if(seconds>0){
                testStatus.setText("Test in "+seconds+" seconds. You can lock the screen.");
                handler.postDelayed(this,1000);
            }
        }
    };
    TextView[] times=new TextView[5];
    Spinner[] modes=new Spinner[5];
    Spinner method,voice,lead,city;
    EditText lat,lon;
    SeekBar volume;
    Button allow,exact;
    static final int[] LEADS={0,5,10,15,30};
    static final String[][] CITIES={
        {"Choose a city or enter coordinates","",""},
        {"Freetown","8.4844","-13.2344"},{"Bo","7.9647","-11.7383"},
        {"Kenema","7.8767","-11.1900"},{"Makeni","8.8833","-12.0500"},
        {"Koidu","8.6439","-10.9714"},{"Port Loko","8.7667","-12.7833"},
        {"Conakry","9.6412","-13.5784"},{"Monrovia","6.3156","-10.8074"},
        {"Banjul","13.4549","-16.5790"},{"Dakar","14.7167","-17.4677"},
        {"London","51.5074","-0.1278"},{"Reykjavik","64.1466","-21.9426"}
    };
    int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    GradientDrawable bg(int c,int radius){
        GradientDrawable d=new GradientDrawable();d.setCornerRadius(dp(radius));d.setColor(c);return d;
    }
    LinearLayout panel(int color){
        LinearLayout b=new LinearLayout(this);
        b.setOrientation(LinearLayout.VERTICAL);b.setPadding(dp(16),dp(14),dp(16),dp(16));
        b.setBackground(bg(color,19));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.bottomMargin=dp(14);
        column.addView(b,lp);return b;
    }
    TextView text(LinearLayout box,String str,int size,int color,boolean bold) {
        TextView t=new TextView(this);t.setText(str);t.setTextColor(color);t.setTextSize(size);
        t.setPadding(0,dp(4),0,dp(5));if(bold)t.setTypeface(Typeface.DEFAULT_BOLD);
        box.addView(t);return t;
    }
    TextView heading(LinearLayout box,String str){return text(box,str,20,INK,true);}
    TextView note(LinearLayout box,String str){return text(box,str,14,INK,false);}
    Button button(LinearLayout box,String label,boolean strong,Runnable click){
        Button b=new Button(this);b.setAllCaps(false);b.setTextSize(16);b.setText(label);
        b.setTextColor(strong?WHITE:TEAL);b.setBackground(bg(strong?TEAL:0xffe0f2eb,13));
        b.setMinHeight(dp(50));b.setOnClickListener(v->click.run());
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(9);
        box.addView(b,lp);return b;
    }
    Spinner spinner(LinearLayout box,String label,String[] options,int selected){
        Spinner s=new Spinner(this);
        ArrayAdapter<String> a=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,options);
        a.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        s.setAdapter(a);s.setSelection(selected);s.setContentDescription(label);
        box.addView(s,new LinearLayout.LayoutParams(-1,dp(50)));return s;
    }
    EditText coordinate(LinearLayout box,String key,String hint) {
        EditText e=new EditText(this);e.setHint(hint);e.setContentDescription(hint);
        e.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL|InputType.TYPE_NUMBER_FLAG_SIGNED);
        e.setSingleLine(true);e.setText(p.getString(key,""));e.setMinHeight(dp(48));box.addView(e);return e;
    }
    void message(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    final View[] screens=new View[4];
    final Button[] tabs=new Button[4];
    FrameLayout pages;
    CompanionWeb web;
    int active;
    void page(int index,String title){
        ScrollView scroll=new ScrollView(this);
        screens[index]=scroll;
        pages.addView(scroll);
        column=new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(15),dp(16),dp(15),dp(20));
        scroll.addView(column);
        LinearLayout top=panel(0xff064d47);
        text(top,"DEEN COMPANION",12,0xffffd888,true).setLetterSpacing(.14f);
        text(top,title,28,WHITE,true);
    }
    boolean unified;
    LinearLayout bar;
    Button back;
    void updateNavigation(){
        bar.setVisibility(unified ? View.GONE : View.VISIBLE);
        back.setVisibility(unified && active!=0 ? View.VISIBLE : View.GONE);
    }
    void select(int index){
        if(index==2 && screens[2]==null){page(2,"Feature reminders");addRoutines();}
        if(index==3 && screens[3]==null){page(3,"Giving");addGiving();}
        active=index;
        updateNavigation();
        for(int i=0;i<4;i++){
            if(screens[i]!=null)screens[i].setVisibility(i==index?View.VISIBLE:View.GONE);
            tabs[i].setSelected(i==index);
            tabs[i].setBackground(bg(i==index?TEAL:WHITE,14));
            tabs[i].setTextColor(i==index?WHITE:INK);
        }
        if(index==0)web.start();
    }
    void route(Intent intent){
        String action=intent.getAction();
        if("alarms".equals(action)){select(1);return;}
        for(Routine r:Routine.values())if(r.key().equals(action)){
            if(r==Routine.CHARITY)select(3);
            else {web.open(r.path);select(0);}
            return;
        }
        select(0);
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);setIntent(intent);route(intent);
    }
    @Override protected void onSaveInstanceState(Bundle b){
        super.onSaveInstanceState(b);b.putInt("tab",active);web.browser.saveState(b);
    }
    void navigateBack(){
        if(active!=0)select(0);
        else if(web.browser.canGoBack())web.browser.goBack();
        else if(!isTaskRoot() || !moveTaskToBack(false))finish();
    }
    @Override public void onBackPressed(){navigateBack();}
    @Override protected void onActivityResult(int code,int status,Intent data){
        super.onActivityResult(code,status,data);
        if(code==BackupFiles.PICK || code==BackupFiles.SAVE)web.backups.result(code,status,data);
    }
    @Override protected void onDestroy(){
        web.backups.cancel();
        web.removeView(web.browser);web.browser.destroy();super.onDestroy();
    }
    @Override protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::navigateBack);
        }
        p=Alarm.prefs(this);
        setVolumeControlStream(AudioManager.STREAM_ALARM);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(PAPER);
        root.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        bar=new LinearLayout(this);
        bar.setBackgroundColor(WHITE);bar.setPadding(dp(5),dp(5),dp(5),dp(5));
        root.addView(bar);
        back=button(root,"←  Back to Deen",false,()->select(0));
        back.setVisibility(View.GONE);
        String[] labels={"Deen","Alarms","Reminders","Giving"};
        for(int i=0;i<4;i++){
            final int id=i;
            Button b=tabs[i]=new Button(this);
            b.setText(labels[i]);b.setTextSize(14);b.setAllCaps(false);
            b.setPadding(0,0,0,0);b.setMinHeight(dp(48));
            b.setOnClickListener(v->select(id));
            bar.addView(b,new LinearLayout.LayoutParams(0,-2,i==2?1.6f:1f));
        }
        pages=new FrameLayout(this);root.addView(pages,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        screens[0]=web=new CompanionWeb(this);pages.addView(web);
        page(1,"Prayer alarms");
        LinearLayout top=(LinearLayout)column.getChildAt(0);
        state=text(top,"",17,WHITE,true);state.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        text(top,"On this phone  •  "+ZoneId.systemDefault().getId(),14,0xffd0ece5,false);
        button(top,"Stop adhan",false,()->{
            stopService(new Intent(this,Player.class));Alarm.schedule(this,Alarm.TEST,0);
            p.edit().remove("testAt").apply();updateCountdown();message("Sound and test stopped.");
        });
        LinearLayout access=panel(WHITE);
        heading(access,"Phone permissions");
        permissions=note(access,"");
        allow=button(access,"Allow notifications",true,()->{
            if(Build.VERSION.SDK_INT>=33 && !p.getBoolean("asked",false)){
                p.edit().putBoolean("asked",true).apply();
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
            } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
        });
        exact=button(access,"Allow alarms and reminders",true,()->{
            if(Build.VERSION.SDK_INT>=31)startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
        });
        LinearLayout testOptions=new LinearLayout(this);
        testOptions.setOrientation(LinearLayout.VERTICAL);
        testOptions.setVisibility(View.GONE);
        Button testing=button(access,"Alarm test settings",false,()->{});
        testing.setOnClickListener(v->{
            boolean open=testOptions.getVisibility()!=View.VISIBLE;
            testOptions.setVisibility(open?View.VISIBLE:View.GONE);
            testing.setText(open?"Hide alarm test settings":"Alarm test settings");
        });
        access.addView(testOptions);
        button(testOptions,"Test adhan in 30 seconds",false,()->{
            if(!ready())return;
            saveAudio();
            try{
                long at=System.currentTimeMillis()+30000;
                Alarm.schedule(this,Alarm.TEST,at);
                p.edit().putLong("testAt",at).apply();
                updateCountdown();
            }catch(SecurityException ex){message("Allow exact alarms first.");}
        });
        testStatus=text(access,"",15,TEAL,true);

        LinearLayout area=panel(WHITE);
        heading(area,"Prayer location");
        note(area,"Use a place in your phone's time zone. Coordinates stay on this phone.");
        String[] names=new String[CITIES.length];for(int i=0;i<names.length;i++)names[i]=CITIES[i][0];
        city=spinner(area,"City",names,0);
        lat=coordinate(area,"lat","Latitude");lon=coordinate(area,"lon","Longitude");
        city.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
            public void onNothingSelected(AdapterView<?> a){}
            public void onItemSelected(AdapterView<?> a,View v,int index,long id){
                if(index==0)return;
                lat.setText(CITIES[index][1]);lon.setText(CITIES[index][2]);
                preview();
            }
        });
        note(area,"Calculation method  •  Standard Asr");
        method=spinner(area,"Calculation method",Times.LABELS,p.getInt("method",0));
        button(area,"Preview today's times",false,this::preview);
        LinearLayout plan=panel(WHITE);
        heading(plan,"Today's prayers");
        note(plan,"Check the times against your local mosque before enabling alarms.");
        for(int i=0;i<5;i++){
            LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);plan.addView(row);
            times[i]=text(row,Times.NAMES[i],16,INK,true);
            times[i].setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
            modes[i]=spinner(row,Times.NAMES[i]+" alarm",new String[]{"Off","Notification","Adhan"},p.getInt("m"+i,2));
            modes[i].setLayoutParams(new LinearLayout.LayoutParams(0,dp(56),1.15f));
        }
        note(plan,"Early notification for enabled prayers");
        lead=spinner(plan,"Early reminder",new String[]{"None","5 minutes before","10 minutes before","15 minutes before","30 minutes before"},p.getInt("leadIndex",0));
        LinearLayout sound=panel(WHITE);
        heading(sound,"Adhan sound");
        voice=spinner(sound,"Recording",new String[]{"Aaqib Azeez","Beautiful adhan","Azan"},p.getInt("voice",0));
        volumeText=note(sound,"");
        volume=new SeekBar(this);volume.setContentDescription("Adhan volume");volume.setMax(100);volume.setMin(10);
        volume.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar s,int v,boolean u){volumeText.setText("Playback level   "+v+"% of alarm volume");}
            public void onStartTrackingTouch(SeekBar s){}
            public void onStopTrackingTouch(SeekBar s){}
        });
        volume.setProgress(p.getInt("volume",60));sound.addView(volume,new LinearLayout.LayoutParams(-1,dp(48)));
        button(sound,"Save and enable daily alarms",true,this::save);
        button(sound,"Turn off prayer alarms",false,()->{
            p.edit().putBoolean("on",false).remove("testAt").apply();Alarm.cancel(this);updateCountdown();state.setText("Daily alarms are off.");
            message("Prayer alarms stopped. Daily practices are managed separately.");
        });
        note(sound,"Tests save your voice and playback level. Daily changes take effect when you save. Turn off duplicate web reminders after testing.");
        button(column,"Audio credits and licenses",false,()->{
            try(java.io.InputStream in=getAssets().open("credits.txt")){
                java.util.Scanner scan=new java.util.Scanner(in,"UTF-8").useDelimiter("\\A");
                new AlertDialog.Builder(this).setTitle("Credits").setMessage(scan.next()).setPositiveButton("Close",null).show();
            }catch(Exception e){message("Credits unavailable.");}
        });
        if(p.contains("lat"))preview();
        if(bundle==null)route(getIntent());
        else {
            web.started=web.browser.restoreState(bundle)!=null;
            select(bundle.getInt("tab"));
        }
    }
    void openExternal(String url){
        String host=Site.host(url);
        if(host==null && !url.startsWith("mailto:"))return;
        new AlertDialog.Builder(this).setTitle(host==null?"Open email app?":"Leave Deen?")
            .setMessage(host==null?Uri.parse(url).getSchemeSpecificPart().split("[?]")[0]:host)
            .setNegativeButton("Cancel",null).setPositiveButton("Continue",(d,w)->launch(url)).show();
    }
    void launch(String url){
        try{
            Uri uri=Uri.parse(url);
            startActivity(new Intent("mailto".equals(uri.getScheme())?Intent.ACTION_SENDTO:Intent.ACTION_VIEW,uri));
        }catch(ActivityNotFoundException e){message("No app available to open this link.");}
    }
    void addGiving(){
        LinearLayout box=panel(WHITE);
        note(box,"Payments open outside Deen. Check the recipient, amount, currency and frequency before confirming.");
        button(box,"Open giving journal",false,()->{web.open("donate#journal");select(0);});
        try(java.io.InputStream in=getAssets().open("giving.json")){
            org.json.JSONObject data=new org.json.JSONObject(new java.util.Scanner(in,"UTF-8").useDelimiter("\\A").next());
            org.json.JSONArray gifts=data.getJSONArray("gifts");
            for(int i=0;i<gifts.length();i++){
                LinearLayout options=panel(WHITE);
                org.json.JSONObject gift=gifts.getJSONObject(i);
                text(options,gift.getString("category"),13,TEAL,true);
                heading(options,gift.getString("title"));
                note(options,gift.getString("detail"));
                org.json.JSONArray actions=gift.getJSONArray("actions");
                for(int j=0;j<actions.length();j++){
                    org.json.JSONObject action=actions.getJSONObject(j);
                    String url=action.getString("url");
                    button(options,action.getString("label")+" ↗",true,()->openExternal(url));
                }
                note(options,Uri.parse(actions.getJSONObject(0).getString("url")).getHost());
            }
            String email=data.getString("contact");
            if(!email.isEmpty()){
                LinearLayout options=panel(WHITE);
                heading(options,"Support Deen");
                note(options,"Enquiries only. Never send financial details by email.");
                button(options,"Email "+email,false,()->openExternal("mailto:"+email+"?subject=Supporting%20Deen%20Companion"));
            }
        }catch(Exception e){note(box,"Giving options could not load.");}
    }
    String clock(int minute) {
        return String.format(Locale.getDefault(),"%02d:%02d",minute/60,minute%60);
    }
    void addRoutines() {
        LinearLayout box=panel(WHITE);

        TextView summary=note(box,"");
        LinearLayout options=new LinearLayout(this);
        options.setOrientation(LinearLayout.VERTICAL);

        Runnable count=()->{
            int n=0;
            for(Routine r:Routine.values())if(p.getBoolean(r.key(),false))n++;
            summary.setText(n+" selected. Android may delay these reminders. Tap a notification to open that feature in Deen Companion.");
        };
        count.run();
        box.addView(options);
        note(options,"Changes save immediately. Times use your phone clock. Avoid selecting the same reminder in both apps.");
        EditText search=new EditText(this);
        search.setHint("Find a feature");
        search.setSingleLine(true);
        search.setMinHeight(dp(48));
        options.addView(search);
        CheckBox selected=new CheckBox(this);
        selected.setText("Show selected only");
        selected.setMinHeight(dp(48));
        options.addView(selected);
        LinearLayout rows=new LinearLayout(this);
        rows.setOrientation(LinearLayout.VERTICAL);
        options.addView(rows);
        TextView empty=note(options,"No matching reminders.");
        Runnable filter=()->{
            String term=search.getText().toString().toLowerCase(Locale.ROOT).trim();
            int visible=0;
            for(int n=0;n<rows.getChildCount();n++){
                View row=rows.getChildAt(n);
                Routine r=(Routine)row.getTag();
                boolean show=(r.title+" "+r.path+" "+r.cadence()).toLowerCase(Locale.ROOT).contains(term)
                    && (!selected.isChecked()||p.getBoolean(r.key(),false));
                row.setVisibility(show?View.VISIBLE:View.GONE);
                if(show)visible++;
            }
            empty.setVisibility(visible==0?View.VISIBLE:View.GONE);
        };
        selected.setOnCheckedChangeListener((v,on)->filter.run());
        search.addTextChangedListener(new android.text.TextWatcher(){
            public void afterTextChanged(android.text.Editable text){filter.run();}
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
        });
        for(Routine r:Routine.values()){
            if(r==Routine.SPONSOR && !p.getBoolean(r.key(),false))continue;
            LinearLayout row=new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setTag(r);
            rows.addView(row);
            CheckBox check=new CheckBox(this);
            check.setText(r.title+"\n"+r.cadence());check.setTextColor(INK);
            check.setMinHeight(dp(62));
            check.setChecked(p.getBoolean(r.key(),false));
            row.addView(check,new LinearLayout.LayoutParams(0,-2,1));
            check.setOnCheckedChangeListener((v,on)->{
                if(on&&!Alarm.notices(this)){
                    check.setChecked(false);
                    message("Allow notifications above first.");
                    return;
                }
                p.edit().putBoolean(r.key(),on).apply();
                RoutineReceiver.schedule(this,r);
                count.run();
                filter.run();
            });
            String key=r.key()+".minute";
            Button time=button(row,clock(p.getInt(key,r.time)),false,()->{});
            time.setLayoutParams(new LinearLayout.LayoutParams(dp(82),dp(48)));
            time.setContentDescription(r.title+" time "+time.getText());
            time.setOnClickListener(v->{
                int now=p.getInt(key,r.time);
                new TimePickerDialog(this,(view,h,m)->{
                    int minute=h*60+m;
                    p.edit().putInt(key,minute).apply();
                    time.setText(clock(minute));
                    time.setContentDescription(r.title+" time "+time.getText());
                    RoutineReceiver.schedule(this,r);
                },now/60,now%60,true).show();
            });
        }
        filter.run();
    }
    @Override protected void onResume(){
        super.onResume();web.browser.onResume();
        updateCountdown();
        refreshAccess();
    }
    @Override protected void onPause(){
        handler.removeCallbacks(countdown);
        web.browser.onPause();super.onPause();
    }
    void updateCountdown(){
        handler.removeCallbacks(countdown);
        countdown.run();
    }
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] grants){
        super.onRequestPermissionsResult(request,names,grants);
        if(request==42){web.complete(grants);return;}
        refreshAccess();
    }
    void refreshAccess(){
        boolean n=Alarm.notices(this),a=Alarm.exact(this);
        RoutineReceiver.restore(this);
        allow.setVisibility(n?View.GONE:View.VISIBLE);exact.setVisibility(a?View.GONE:View.VISIBLE);
        int level=getSystemService(AudioManager.class).getStreamVolume(AudioManager.STREAM_ALARM);
        permissions.setText((n?"Notifications allowed":"Notifications needed")+"\n"+(a?"Exact alarms allowed":"Exact alarms needed")+"\n"+(level==0?"Alarm volume is muted. Use the phone volume keys.":"Alarm volume is on. Use the volume keys here to adjust it."));
        state.setText(Alarm.refresh(this));
    }
    boolean ready(){
        if(Alarm.notices(this)&&Alarm.exact(this)) return true;
        message("Allow notifications and alarms at the top of this page.");return false;
    }
    void saveAudio(){
        p.edit().putInt("voice",voice.getSelectedItemPosition()).putInt("volume",volume.getProgress()).apply();
    }
    boolean preview(){
        try{
            Times t=new Times(lat.getText().toString(),lon.getText().toString(),method.getSelectedItemPosition());
            Date[] dates=t.day(LocalDate.now());
            SimpleDateFormat f=new SimpleDateFormat("HH:mm",Locale.getDefault());
            for(int i=0;i<5;i++)times[i].setText(Times.NAMES[i]+"\n"+(dates[i]==null?"Unavailable":f.format(dates[i])));
            return true;
        }catch(RuntimeException ex){message("Choose a city or check both coordinates.");return false;}
    }
    void save(){
        if(!preview()||!ready())return;
        SharedPreferences.Editor e=p.edit().putString("lat",lat.getText().toString()).putString("lon",lon.getText().toString())
            .putInt("method",method.getSelectedItemPosition()).putInt("leadIndex",lead.getSelectedItemPosition())
            .putInt("lead",LEADS[lead.getSelectedItemPosition()]);
        for(int i=0;i<5;i++)e.putInt("m"+i,modes[i].getSelectedItemPosition());
        e.putBoolean("on",true).apply();saveAudio();
        String result=Alarm.refresh(this);state.setText(result);message(result);
    }
}
