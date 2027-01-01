package com.abdulaibah.deen.alarms;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;
import android.webkit.WebMessagePort;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

final class BackupFiles {
    static final int PICK=701, SAVE=702;
    private final Main app;
    private final CompanionWeb web;
    private ValueCallback<Uri[]> input;
    private byte[] output;
    private WebMessagePort owner;

    BackupFiles(Main app, CompanionWeb web){this.app=app;this.web=web;}

    boolean choose(ValueCallback<Uri[]> cb,FileChooserParams params){
        if(!web.trusted() || input!=null || output!=null || params.getMode()!=FileChooserParams.MODE_OPEN)return false;
        String[] types=params.getAcceptTypes();
        if(types.length!=1 || !"application/json".equals(types[0]))return false;
        input=cb;
        owner=web.locationPort;
        try{
            app.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),PICK);
        }catch(RuntimeException ex){cancel();app.message("Could not open the file picker.");}
        return true;
    }

    void save(WebMessagePort port,String json){
        if(!web.trusted() || port!=web.locationPort || input!=null || output!=null)return;
        try{
            JSONObject data=new JSONObject(json);
            if(!"deen-companion".equals(data.getString("app")) || data.getInt("version")!=1 ||
                data.optJSONObject("data")==null)throw new IllegalArgumentException();
            output=json.getBytes(StandardCharsets.UTF_8);
            owner=port;
            app.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                .putExtra(Intent.EXTRA_TITLE,"deen-companion-backup.json"),SAVE);
        }catch(Exception ex){cancel();app.message("Could not prepare the backup.");}
    }

    void cancel(){
        ValueCallback<Uri[]> pending=input;
        input=null;output=null;owner=null;
        if(pending!=null)pending.onReceiveValue(null);
    }

    void result(int code,int status,Intent data){
        Uri uri=status==Activity.RESULT_OK && data!=null?data.getData():null;
        if(uri==null || !"content".equals(uri.getScheme()) || owner!=web.locationPort || !web.trusted()){
            cancel();app.message("Backup action cancelled.");return;
        }
        if(code==PICK && input!=null){
            ValueCallback<Uri[]> cb=input;
            input=null;owner=null;
            cb.onReceiveValue(new Uri[]{uri});
        }else if(code==SAVE && output!=null){
            byte[] bytes=output;
            output=null;owner=null;
            new Thread(()->{
                try(OutputStream stream=app.getContentResolver().openOutputStream(uri,"wt")){
                    stream.write(bytes);
                }catch(Exception ex){
                    app.runOnUiThread(()->app.message("Could not write the backup."));return;
                }
                app.runOnUiThread(()->app.message("Backup saved."));
            }).start();
        }
    }
}
