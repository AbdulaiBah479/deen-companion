package com.abdulaibah.deen.alarms;

import java.net.URI;

final class Site {
    enum Location { DENY, ASK, ALLOW }
    static Location location(String origin, String page, boolean visible, boolean granted){
        if(!visible || !internal(origin) || !internal(page))return Location.DENY;
        return granted ? Location.ALLOW : Location.ASK;
    }
    static final String ROOT="https://deen-companion-six.vercel.app";
    static String host(String link){
        if(link==null)return null;
        try{
            URI u=URI.create(link);
            if(!"https".equals(u.getScheme()) || u.getRawUserInfo()!=null ||
                (u.getPort()!=-1 && u.getPort()!=443))return null;
            return u.getHost();
        }catch(IllegalArgumentException e){return null;}
    }
    static boolean internal(String link){
        return URI.create(ROOT).getHost().equalsIgnoreCase(host(link));
    }
}
