package io.github.nill7676.kapital;

import android.app.*;
import android.accounts.AccountManager;
import android.content.*;
import android.net.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String OLD="https://kapital-personal-6842.freshheart2.chatgpt.site";
    private static final String HOME=ORIGIN+"/";
    private WebView web;
    private ProgressBar progress;
    private boolean previous;
    private ValueCallback<Uri[]> picker;
    private String exportData;

    private boolean connected() {
        ConnectivityManager manager=getSystemService(ConnectivityManager.class);
        NetworkCapabilities caps=manager.getNetworkCapabilities(manager.getActiveNetwork());
        return caps!=null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private boolean local(Uri u) {
        return "https".equals(u.getScheme()) && Uri.parse(ORIGIN).getAuthority().equals(u.getAuthority());
    }

    private boolean trusted(Uri uri){
        return local(uri)||("https".equals(uri.getScheme())&&Uri.parse(OLD).getAuthority().equals(uri.getAuthority()));
    }
    private void transferDialog(){
        if(isFinishing()||web.getUrl()==null||!local(Uri.parse(web.getUrl())))return;
        Dialog dialog=new Dialog(this,android.R.style.Theme_Material_NoActionBar);
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setFitsSystemWindows(true);
        TextView hint=new TextView(this);
        hint.setPadding(30,26,30,18);
        hint.setText("Войдите в прежний учёт и проверьте суммы. Затем нажмите «Скопировать».");
        box.addView(hint);
        WebView source=new WebView(this);
        box.addView(source,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout buttons=new LinearLayout(this);
        Button cancel=new Button(this),copy=new Button(this);
        cancel.setText("Назад");copy.setText("Скопировать");
        buttons.addView(cancel,new LinearLayout.LayoutParams(0,-2,1));
        buttons.addView(copy,new LinearLayout.LayoutParams(0,-2,2));
        box.addView(buttons);
        dialog.setContentView(box);
        cancel.setOnClickListener(v->dialog.dismiss());
        dialog.setOnDismissListener(d->{source.stopLoading();box.removeView(source);source.destroy();});
        WebSettings settings=source.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        source.setWebChromeClient(new WebChromeClient());
        source.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
                return !"https".equals(req.getUrl().getScheme());
            }
            @Override public void onPageFinished(WebView w,String url){
                if(url.startsWith(OLD+"/")){
                    w.evaluateJavascript("if(location.origin==="+JSONObject.quote(OLD)+"&&typeof profile==='function'&&demo&&!document.querySelector('dialog[open]'))profile()",null);
                }
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError e){
                if(req.isForMainFrame())hint.setText("Не удалось открыть прежний учёт. Можно перенести JSON с компьютера через «Из файла».");
            }
        });
        copy.setOnClickListener(v->{
            if(source.getUrl()==null||!source.getUrl().startsWith(OLD+"/")){
                hint.setText("Завершите вход в прежний учёт.");return;
            }
            copy.setEnabled(false);
            String read="(()=>{if(location.origin!=="+JSONObject.quote(OLD)+"||typeof demo==='undefined'||demo||!vault)return null;"+
                "if(typeof writing!=='undefined'&&writing||sending)return false;return JSON.stringify(db)})()";
            source.evaluateJavascript(read,raw->{
                if(!dialog.isShowing())return;
                copy.setEnabled(true);
                if("false".equals(raw)){hint.setText("Дождитесь сохранения записей и повторите.");return;}
                try{
                    Object parsed=new JSONTokener(raw).nextValue();
                    if(!(parsed instanceof String)){hint.setText("Сначала откройте прежний профиль с записями. Примеры не переносятся.");return;}
                    if(web.getUrl()==null||!local(Uri.parse(web.getUrl())))return;
                    String quoted=JSONObject.quote((String)parsed);
                    web.evaluateJavascript("if(location.origin==="+JSONObject.quote(ORIGIN)+")previewBook(JSON.parse("+quoted+"))",null);
                    dialog.dismiss();
                }catch(Exception e){hint.setText("Перенос не выполнен. Попробуйте загрузить файл JSON.");}
            });
        });
        dialog.show();
        source.loadUrl(OLD+"/");
    }
    private void chooseGoogle(){
        try{
            Intent i=AccountManager.newChooseAccountIntent(null,null,new String[]{"com.google"},null,null,null,null);
            startActivityForResult(i,31);
        }catch(Exception e){Toast.makeText(this,"Системный выбор аккаунта недоступен. Используйте профиль телефона.",Toast.LENGTH_LONG).show();}
    }
    private void checkUpdate(boolean manual){
        new Thread(()->{
            try(InputStream stream=Prices.get("https://raw.githubusercontent.com/Nill7676/Kapital/main/android/version.json")){
                BufferedReader reader=new BufferedReader(new InputStreamReader(stream,"UTF-8"));
                int code=new JSONObject(reader.readLine()).getInt("code");
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed()||previous)return;
                    if(code>3)new AlertDialog.Builder(this).setTitle("Доступна новая версия")
                       .setMessage("Открыть страницу загрузки на GitHub?")
                       .setPositiveButton("Открыть",(d,i)->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/Nill7676/Kapital#android")));}catch(Exception ignored){}})
                       .setNegativeButton("Позже",null).show();
                    else if(manual)Toast.makeText(this,"Установлена последняя версия",Toast.LENGTH_SHORT).show();
                });
            }catch(Exception e){if(manual)runOnUiThread(()->Toast.makeText(this,"Не удалось проверить обновления",Toast.LENGTH_LONG).show());}
        }).start();
    }
    private WebResourceResponse packaged(String name,String mime) {
        try {
            WebResourceResponse res=new WebResourceResponse(mime,mime.equals("image/png")?null:"UTF-8",getAssets().open(name));
            res.setResponseHeaders(Collections.singletonMap("Cache-Control","no-store"));
            return res;
        } catch(IOException ex) { return null; }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(0xff101625);
        if(Build.VERSION.SDK_INT>=35) {
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets edges=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        web.setBackgroundColor(0xff101625);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        root.addView(progress,new FrameLayout.LayoutParams(-1,Math.round(3*getResources().getDisplayMetrics().density)));
        setContentView(root);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();
                if(!request.isForMainFrame())return !local(u)&&!previous;
                if(view.getUrl()!=null&&local(Uri.parse(view.getUrl()))){
                    if("kapital:transfer".equals(u.toString())){transferDialog();return true;}
                    if("kapital:google".equals(u.toString())){chooseGoogle();return true;}
                    if("kapital:update".equals(u.toString())){checkUpdate(true);return true;}
                    if("kapital:previous".equals(u.toString())){previous=true;view.loadUrl(OLD+"/");return true;}
                }
                if("kapital:export".equals(u.toString())){
                    if(view.getUrl()!=null&&trusted(Uri.parse(view.getUrl())))confirmExport();
                    return true;
                }
                if(!"https".equals(u.getScheme()))return true;
                String h=u.getHost();
                if(local(u)||previous&&h!=null&&(h.equals("chatgpt.com")||h.endsWith(".chatgpt.com")||
                    h.endsWith(".openai.com")||h.equals("openai.com")||h.endsWith(".chatgpt.site")||
                    h.equals("accounts.google.com")||h.equals("appleid.apple.com")||h.equals("login.live.com")))return false;
                try {startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException ignored){}
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                Uri u=request.getUrl();
                if(!local(u))return null;
                String path=u.getPath();
                if("/api/rates".equals(path)){
                    try{
                        return new WebResourceResponse("application/json","UTF-8",new ByteArrayInputStream(Prices.history().getBytes("UTF-8")));
                    }catch(Exception e){return new WebResourceResponse("application/json","UTF-8",null);}
                }
                if("/".equals(path))return packaged("index.html","text/html");
                if(path.matches("/[a-z]+\\.(css|js)"))
                    return packaged(path.substring(1),path.endsWith(".css")?"text/css":"application/javascript");
                if(path.matches("/(icon180|icon192|icon512|mask512)\\.png"))return packaged(path.substring(1),"image/png");
                if("/manifest.webmanifest".equals(path))return packaged("manifest.webmanifest","application/manifest+json");
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError error){
                if(!req.isForMainFrame()||isFinishing())return;
                new AlertDialog.Builder(MainActivity.this).setTitle("Не удалось открыть страницу")
                    .setMessage("Можно вернуться к записям на телефоне.")
                    .setPositiveButton("Капитал",(d,i)->{previous=false;view.loadUrl(HOME);}).show();
            }
            @Override public void onPageFinished(WebView view,String url){
                CookieManager.getInstance().flush();
                if(trusted(Uri.parse(url)))view.evaluateJavascript(
                  "(()=>{if(window.kapitalAndroid)return;window.kapitalAndroid=true;"+
                  "const s=document.createElement('style');s.textContent='a[href*=install]{display:none!important}';document.head.appendChild(s);"+
                  "const send=()=>{location.href='kapital:export'};"+
                  "if(typeof backup==='function')window.backup=send;"+
                  "document.addEventListener('click',e=>{if(e.target.closest('#export')){e.preventDefault();e.stopImmediatePropagation();send()}},true)})()",null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int n){
                progress.setProgress(n);progress.setVisibility(n<100?View.VISIBLE:View.GONE);
            }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(view.getUrl()==null||!trusted(Uri.parse(view.getUrl())))return false;
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
                try{startActivityForResult(i,11);}catch(ActivityNotFoundException e){picker=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        web.setDownloadListener((url,ua,content,mime,len)->{
            if(web.getUrl()==null||!trusted(Uri.parse(web.getUrl()))||!url.startsWith("blob:"+HOME))return;
            confirmExport();
        });
        web.loadUrl(HOME);
        if(connected())checkUpdate(false);
    }
    private void confirmExport(){
            new AlertDialog.Builder(this).setTitle("Сохранить копию учёта?")
              .setMessage("Файл JSON содержит личные данные без шифрования.")
              .setNegativeButton("Отмена",null).setPositiveButton("Сохранить",(d,i)->exportCopy()).show();
    }
    private void exportCopy(){
        if(web.getUrl()==null||!trusted(Uri.parse(web.getUrl())))return;
        web.evaluateJavascript("typeof db==='object'?JSON.stringify(db):null",value->{
            try{
                Object result=new JSONTokener(value).nextValue();
                if(!(result instanceof String))throw new JSONException("missing");
                exportData=(String)result;
                Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                  .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,"Kapital.json");
                startActivityForResult(save,12);
            }catch(Exception e){failure();}
        });
    }
    private void failure(){Toast.makeText(this,"Не удалось сохранить копию",Toast.LENGTH_LONG).show();}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==31){
            if(result==RESULT_OK&&data!=null&&web.getUrl()!=null&&local(Uri.parse(web.getUrl()))){
                String name=data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
                if(name!=null&&"com.google".equals(data.getStringExtra(AccountManager.KEY_ACCOUNT_TYPE)))
                    web.evaluateJavascript("androidAccount("+JSONObject.quote(name)+")",null);
                else Toast.makeText(this,"Выберите аккаунт Google",Toast.LENGTH_SHORT).show();
            }
            return;
        }
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(request==11&&picker!=null){
            picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;
        }
        if(request==12){
            if(uri!=null&&exportData!=null){
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    out.write(exportData.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    Toast.makeText(this,"Копия сохранена",Toast.LENGTH_SHORT).show();
                }catch(Exception e){failure();}
            }
            exportData=null;
        }
    }
    private void back(){if(web.canGoBack())web.goBack();else moveTaskToBack(true);}
    @Override public void onBackPressed(){
        if(previous){previous=false;web.loadUrl(HOME);return;}
        if(web.getUrl()!=null&&local(Uri.parse(web.getUrl()))){
            web.evaluateJavascript("(()=>{const d=Array.from(document.querySelectorAll('dialog[open]')).pop();if(d){d.requestClose?d.requestClose():d.close();return true}if(typeof page==='number'&&page!==0){go(0);return true}return false})()",r->{if(!"true".equals(r))moveTaskToBack(true);});
        }else back();
    }
    @Override protected void onPause(){super.onPause();web.onPause();CookieManager.getInstance().flush();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){if(picker!=null)picker.onReceiveValue(null);web.destroy();super.onDestroy();}
}
