package com.abdulaibah.deen.alarms;

import android.Manifest;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.location.Location;
import android.location.LocationManager;
import android.os.SystemClock;
import android.net.Uri;
import android.view.Gravity;
import android.webkit.*;
import android.widget.*;
import java.util.function.Consumer;

final class CompanionWeb extends FrameLayout {
    final Main app;
    final BackupFiles backups;
    final WebView browser;
    boolean started;
    Consumer<Boolean> pending;
    String retry;
    int expected;
    WebMessagePort locationPort;

    void connectLocation(){
        try(java.io.InputStream in=app.getAssets().open("location.js")){
            String script=new java.util.Scanner(in,"UTF-8").useDelimiter("\\A").next();
            browser.evaluateJavascript(script,ready->{
                if(!"true".equals(ready) || !Site.internal(browser.getUrl()))return;
                WebMessagePort[] pair=browser.createWebMessageChannel();
                locationPort=pair[0];
                locationPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort port,WebMessage message){
                        if(port!=locationPort || !Site.internal(browser.getUrl()))return;
                        String command=message.getData();
                        if("nav:unified".equals(command) || "nav:classic".equals(command)){
                            app.unified="nav:unified".equals(command);
                            app.updateNavigation();
                            return;
                        }
                        if(trusted() && ("open:alarms".equals(command) || "open:reminders".equals(command))){
                            app.select("open:alarms".equals(command)?1:2);
                            return;
                        }
                        if(port==locationPort && "city".equals(message.getData())){
                            offerCity(port);
                            return;
                        }
                        if(port==locationPort && message.getData()!=null && message.getData().startsWith("backup:")){
                            backups.save(port,message.getData().substring(7));
                            return;
                        }
                        if(port==locationPort && message.getData()!=null && message.getData().matches("[1-9][0-9]{0,8}"))
                            recentFix(port,message.getData());
                    }
                });
                browser.postWebMessage(new WebMessage("deen-location-v1",new WebMessagePort[]{pair[1]}),Uri.parse(Site.ROOT));
            });
        }catch(java.io.IOException ignored){ /* WebView can still request a live fix. */ }
    }
    void offerCity(WebMessagePort port){
        if(!trusted() || !app.hasWindowFocus())return;
        for(String[] city:Main.CITIES){
            if(city[1].isEmpty() || !city[1].equals(app.p.getString("lat","")) ||
                !city[2].equals(app.p.getString("lon","")))continue;
            new AlertDialog.Builder(app).setTitle("Use "+city[0]+"?")
                .setMessage("Share this saved city with the Deen website and use it until you change it. Your alarms will stay the same.")
                .setNegativeButton("Cancel",null)
                .setPositiveButton("Use city",(dialog,which)->{
                    if(port!=locationPort || !trusted())return;
                    port.postMessage(new WebMessage("{\"city\":"+org.json.JSONObject.quote(city[0])+
                        ",\"lat\":"+city[1]+",\"lng\":"+city[2]+"}"));
                }).show();
            return;
        }
        app.message("Choose a city in Prayer Times. Your alarm settings use custom coordinates.");
    }
    boolean permitted(WebMessagePort port){
        return port==locationPort && trusted() && app.hasWindowFocus() &&
            app.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    void recentFix(WebMessagePort port,String id){
        if(!permitted(port))return;
        LocationManager manager=app.getSystemService(LocationManager.class);
        if(android.os.Build.VERSION.SDK_INT>=28 && !manager.isLocationEnabled())return;
        Location best=null;
        for(String provider:new String[]{"network","fused","passive"}){
            try{
                if(!manager.isProviderEnabled(provider))continue;
                Location l=manager.getLastKnownLocation(provider);
                if(l!=null && l.hasAccuracy() && (best==null || l.getElapsedRealtimeNanos()>best.getElapsedRealtimeNanos()))best=l;
            }catch(SecurityException | IllegalArgumentException ignored){}
        }
        if(best!=null && sendFix(port,id,best))return;
        if(android.os.Build.VERSION.SDK_INT>=30){
            android.os.CancellationSignal stop=new android.os.CancellationSignal();
            browser.postDelayed(stop::cancel,7500);
            try{
                manager.getCurrentLocation("network",stop,app.getMainExecutor(),fix->{
                    if(fix!=null && permitted(port) && manager.isLocationEnabled())sendFix(port,id,fix);
                });
            }catch(SecurityException | IllegalArgumentException ignored){}
        }
    }
    boolean sendFix(WebMessagePort port,String id,Location best){
        long age=(SystemClock.elapsedRealtimeNanos()-best.getElapsedRealtimeNanos())/1000000L;
        if(age<0 || age>600000 || !best.hasAccuracy())return false;
        String json=String.format(java.util.Locale.ROOT,
            "{\"id\":%s,\"age\":%d,\"lat\":%.3f,\"lng\":%.3f,\"accuracy\":%.1f}",
            id,age,best.getLatitude(),best.getLongitude(),best.getAccuracy());
        port.postMessage(new WebMessage(json));
        return true;
    }

    CompanionWeb(Main main){
        super(main);
        app=main;
        backups=new BackupFiles(main,this);
        browser=new WebView(main);
        addView(browser);
        WebSettings settings=browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(browser,false);
        ProgressBar progress=new ProgressBar(main,null,android.R.attr.progressBarStyleHorizontal);
        addView(progress,new LayoutParams(-1,main.dp(4)));
        LinearLayout error=new LinearLayout(main);
        error.setOrientation(LinearLayout.VERTICAL);
        error.setGravity(Gravity.CENTER_VERTICAL);
        int padding=main.dp(24);
        error.setPadding(padding,padding,padding,padding);
        error.setBackgroundColor(Main.PAPER);
        main.heading(error,"This page couldn't load");
        main.note(error,"Check your connection. Saved Android alarms and reminders still work offline.");
        main.button(error,"Try again",true,()->browser.loadUrl(retry));
        main.button(error,"View prayer alarms",false,()->main.select(1));
        error.setVisibility(GONE);
        addView(error);
        browser.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                String url=r.getUrl().toString();
                if(Site.internal(url))return false;
                if(r.isForMainFrame() && r.hasGesture())main.openExternal(url);
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,Bitmap icon){
                app.unified=false;
                app.updateNavigation();
                backups.cancel();
                if(locationPort!=null){locationPort.close();locationPort=null;}
                if(!Site.internal(url)){v.stopLoading();return;}
                retry=url;
                error.setVisibility(GONE);
            }
            @Override public void onPageFinished(WebView v,String url){
                if(Site.internal(url) && Site.internal(v.getUrl()))connectLocation();
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())error.setVisibility(VISIBLE);
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){
                if(r.isForMainFrame())error.setVisibility(VISIBLE);
            }
        });
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                return backups.choose(cb,params);
            }
            @Override public void onProgressChanged(WebView view,int value){
                progress.setProgress(value);progress.setVisibility(value==100?GONE:VISIBLE);
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){
                String permission=Manifest.permission.ACCESS_COARSE_LOCATION;
                Site.Location decision=Site.location(origin,browser.getUrl(),isShown(),
                    app.checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED);
                // Recheck Android on each request so a one-time grant can expire.
                if(decision==Site.Location.ASK){
                    ask(origin,"approximate location",new String[]{permission},ok->cb.invoke(origin,ok,false));
                }else cb.invoke(origin,decision==Site.Location.ALLOW,false);
            }
            @Override public void onPermissionRequest(PermissionRequest request){
                String[] resources=request.getResources();
                String[] permissions=new String[resources.length];
                for(int i=0;i<resources.length;i++){
                    if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[i]))permissions[i]=Manifest.permission.CAMERA;
                    else if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[i]))permissions[i]=Manifest.permission.RECORD_AUDIO;
                    else {request.deny();return;}
                }
                String what=resources.length==2?"camera and microphone":Manifest.permission.CAMERA.equals(permissions[0])?"camera":"microphone";
                ask(request.getOrigin().toString(),what,permissions,ok->{
                    if(ok)request.grant(resources);else request.deny();
                });
            }
        });
    }
    boolean trusted(){return isShown() && Site.internal(browser.getUrl());}
    void ask(String origin,String what,String[] permissions,Consumer<Boolean> result){
        if(pending!=null || !Site.internal(origin) || !trusted()){result.accept(false);return;}
        pending=result;
        expected=permissions.length;
        new AlertDialog.Builder(app).setTitle("Allow "+what+"?")
            .setMessage(Site.ROOT+" is requesting access for this feature.")
            .setNegativeButton("Decline",(d,w)->complete(new int[0]))
            .setOnCancelListener(d->complete(new int[0]))
            .setPositiveButton("Continue",(d,w)->app.requestPermissions(permissions,42)).show();
    }
    void complete(int[] grants){
        Consumer<Boolean> result=pending;pending=null;
        if(result==null)return;
        boolean ok=trusted() && grants.length==expected;
        for(int g:grants)ok &= g==PackageManager.PERMISSION_GRANTED;
        result.accept(ok);
    }
    void start(){if(!started)open("dashboard");}
    void open(String path){
        started=true;
        retry=Site.ROOT+"/"+path;
        browser.loadUrl(retry);
    }
}
