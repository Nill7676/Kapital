package io.github.nill7676.kapital;
import java.io.*;
import java.net.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.json.*;
import android.util.Xml;
import org.xmlpull.v1.XmlPullParser;
final class Prices {
    static InputStream get(String url) throws Exception {
        HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(4800);
        conn.setReadTimeout(6500);
        conn.setInstanceFollowRedirects(false);
        if(conn.getResponseCode()!=200){conn.disconnect();throw new IOException();}
        return conn.getInputStream();
    }
    static void collect(JSONArray rows,boolean metal) throws Exception {
        LocalDate today=LocalDate.now(ZoneId.of("Europe/Moscow"));
        DateTimeFormatter f=DateTimeFormatter.ofPattern("dd/MM/yyyy");
        String url="https://www.cbr.ru/scripts/"+(metal?"xml_metall.asp?":"XML_dynamic.asp?VAL_NM_RQ=R01235&")+"date_req1="+today.minusDays(365).format(f)+"&date_req2="+today.format(f);
        try(InputStream stream=get(url)){
            XmlPullParser x=Xml.newPullParser();
            x.setInput(stream,"windows-1251");
            String symbol=null,day=null;
            double nominal=1;
            for(int e=x.getEventType();e!=XmlPullParser.END_DOCUMENT;e=x.next()){
                if(e!=XmlPullParser.START_TAG)continue;
                String tag=x.getName();
                if("Record".equals(tag)){
                    String code=x.getAttributeValue(null,"Code");
                    symbol=!metal?"usd":"1".equals(code)?"au":"2".equals(code)?"ag":null;
                    String date=x.getAttributeValue(null,"Date");
                    day=LocalDate.parse(date,DateTimeFormatter.ofPattern("dd.MM.yyyy")).toString();
                    nominal=1;
                }else if("Nominal".equals(tag)){
                    nominal=Double.parseDouble(x.nextText());
                }else if(symbol!=null&&(metal?"Buy":"Value").equals(tag)){
                    double value=Double.parseDouble(x.nextText().trim().replace(',','.'))/nominal;
                    if(Double.isFinite(value)&&value>0)rows.put(new JSONObject().put("symbol",symbol).put("day",day).put("price",value));
                }
            }
        }
    }
    static String history() throws Exception {
        JSONArray rows=new JSONArray();
        boolean failed=false;
        for(boolean metal:new boolean[]{true,false}){
            int n=rows.length();
            try{collect(rows,metal);}catch(Exception ex){failed=true;}
            if(n==rows.length())failed=true;
        }
        return new JSONObject().put("failed",failed).put("rows",rows).toString();
    }
}
