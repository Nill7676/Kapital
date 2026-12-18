package io.github.nill7676.kapital;

import android.app.*;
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
    private static final String ORIGIN="https://kapital-personal-6842.freshheart2.chatgpt.site";
    private static final String HOME=ORIGIN+"/";
    private WebView web;
    private ProgressBar progress;
    private volatile boolean fallback;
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
                if(!request.isForMainFrame())return false;
                if("kapital:export".equals(u.toString())){
                    if(view.getUrl()!=null&&local(Uri.parse(view.getUrl())))confirmExport();
                    return true;
                }
                if(!"https".equals(u.getScheme()))return true;
                String h=u.getHost();
                if(local(u)||h!=null&&(h.equals("chatgpt.com")||h.endsWith(".chatgpt.com")||
                    h.endsWith(".openai.com")||h.equals("openai.com")||h.endsWith(".chatgpt.site")||
                    h.equals("accounts.google.com")||h.equals("appleid.apple.com")||h.equals("login.live.com")))return false;
                try {startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException ignored){}
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                Uri u=request.getUrl();
                if(!local(u)||!"GET".equals(request.getMethod()))return null;
                if(request.isForMainFrame() && "/".equals(u.getPath()) && (fallback||!connected())){
                    fallback=false;
                    return packaged("index.html","text/html");
                }
                String path=u.getPath();
                if("1".equals(u.getQueryParameter("bundled")) && path.matches("/[a-z]+\\.(css|js)"))
                    return packaged(path.substring(1),path.endsWith(".css")?"text/css":"application/javascript");
                if(path.matches("/(icon180|icon192|icon512|mask512)\\.png"))return packaged(path.substring(1),"image/png");
                return null;
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError error){
                if(!req.isForMainFrame())return;
                int e=error.getErrorCode();
                if(local(req.getUrl()) && "/".equals(req.getUrl().getPath()) &&
                    (e==ERROR_HOST_LOOKUP||e==ERROR_CONNECT||e==ERROR_TIMEOUT||e==ERROR_IO)){
                    fallback=true;
                    view.post(()->view.loadUrl(HOME));
                }else if(!isFinishing()){
                    new AlertDialog.Builder(MainActivity.this).setTitle("Не удалось открыть страницу")
                      .setMessage("Проверьте интернет или вернитесь к учёту.")
                      .setPositiveButton("Капитал",(d,i)->view.loadUrl(HOME)).setNegativeButton("Назад",(d,i)->back()).show();
                }
            }
            @Override public void onPageFinished(WebView view,String url){
                CookieManager.getInstance().flush();
                if(local(Uri.parse(url)))view.evaluateJavascript(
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
                if(view.getUrl()==null||!local(Uri.parse(view.getUrl())))return false;
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
                try{startActivityForResult(i,11);}catch(ActivityNotFoundException e){picker=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        web.setDownloadListener((url,ua,content,mime,len)->{
            if(web.getUrl()==null||!local(Uri.parse(web.getUrl()))||!url.startsWith("blob:"+HOME))return;
            confirmExport();
        });
        web.loadUrl(HOME);
    }
    private void confirmExport(){
            new AlertDialog.Builder(this).setTitle("Сохранить копию учёта?")
              .setMessage("Файл JSON содержит личные данные без шифрования.")
              .setNegativeButton("Отмена",null).setPositiveButton("Сохранить",(d,i)->exportCopy()).show();
    }
    private void exportCopy(){
        if(web.getUrl()==null||!local(Uri.parse(web.getUrl())))return;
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
        if(web.getUrl()!=null&&local(Uri.parse(web.getUrl()))){
            web.evaluateJavascript("(()=>{const d=Array.from(document.querySelectorAll('dialog[open]')).pop();if(d){d.requestClose?d.requestClose():d.close();return true}if(typeof page==='number'&&page!==0){go(0);return true}return false})()",r->{if(!"true".equals(r))moveTaskToBack(true);});
        }else back();
    }
    @Override protected void onPause(){super.onPause();web.onPause();CookieManager.getInstance().flush();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){if(picker!=null)picker.onReceiveValue(null);web.destroy();super.onDestroy();}
}
