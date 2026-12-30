package app.mitaller.ordenes;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.speech.RecognizerIntent;
import android.util.AtomicFile;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** Muestra assets/index.html y le presta Bluetooth, archivos y portapapeles. */
@SuppressLint({"MissingPermission", "SetJavaScriptEnabled"})
public class Main extends Activity {
  static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
  static final UUID CCC = UUID.fromString("00002902-0000-1000-8000-00805F9B34FB");
  WebView web;
  BluetoothAdapter bt;
  Runnable afterPermission;
  String backupText, dictField;
  Link link;
  Updater upd;
  static long lastCrash = -100000;
  final Handler ui = new Handler(Looper.getMainLooper());

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    BluetoothManager m = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
    bt = m == null ? null : m.getAdapter();
    upd = new Updater(this, o -> emit("upd", o));
    web = new WebView(this);
    web.setFitsSystemWindows(true);
    setContentView(web);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setMediaPlaybackRequiresUserGesture(false);
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith("file:///android_asset/")) return false;
        open(r.getUrl().toString());
        return true;
      }
      /** Si el motor web del teléfono falla, se vuelve a abrir la pantalla en vez de cerrar la app. */
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        long now = SystemClock.elapsedRealtime();
        boolean again = now - lastCrash < 10000;
        lastCrash = now;
        if (again) finish(); else recreate();
        return true;
      }
    });
    IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_FOUND);
    f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(rx, f, Context.RECEIVER_EXPORTED); else registerReceiver(rx, f);
    web.loadUrl("file:///android_asset/index.html");
  }

  @Override protected void onDestroy() { unregisterReceiver(rx); drop(); web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

  void emit(String ev, Object data) {
    String d = data == null ? "null" : data instanceof JSONObject ? data.toString() : JSONObject.quote(data.toString());
    ui.post(() -> web.evaluateJavascript("window.elm&&elm('" + ev + "'," + d + ")", null));
  }

  void open(String url) {
    if (!url.startsWith("https://")) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
    catch (ActivityNotFoundException e) { emit("toast", "No hay una app para abrir ese enlace."); }
  }

  // ---- permisos y Bluetooth encendido ----
  void withBluetooth(Runnable r) {
    if (bt == null) { emit("error", "Este teléfono no tiene Bluetooth."); return; }
    String[] need = Build.VERSION.SDK_INT >= 31
        ? new String[]{Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN}
        : new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
    for (String p : need) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
      afterPermission = r; requestPermissions(need, 1); return;
    }
    if (!bt.isEnabled()) { afterPermission = r; startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), 2); return; }
    r.run();
  }

  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    Runnable r = afterPermission; afterPermission = null;
    boolean ok = g.length > 0; for (int x : g) ok &= x == PackageManager.PERMISSION_GRANTED;
    if (!ok) emit("error", "Falta el permiso de Bluetooth. Actívalo en Ajustes del teléfono, Aplicaciones, Mi taller, Permisos.");
    else if (r != null) withBluetooth(r);
  }

  @Override protected void onActivityResult(int c, int res, Intent i) {
    if (c == 2) {
      Runnable r = afterPermission; afterPermission = null;
      if (res == RESULT_OK && r != null) r.run(); else emit("error", "Enciende el Bluetooth para conectar el escáner.");
      return;
    }
    if (c == Updater.ALLOW) { upd.allowed(); return; }
    if (c == 5) {
      ArrayList<String> t = i == null ? null : i.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
      if (res == RESULT_OK && t != null && !t.isEmpty()) try { emit("dictado", new JSONObject().put("field", dictField).put("text", t.get(0))); } catch (JSONException e) { /* no pasa */ }
      return;
    }
    if (res != RESULT_OK || i == null || i.getData() == null) return;
    try {
      if (c == 3) {
        try (OutputStream o = getContentResolver().openOutputStream(i.getData(), "wt")) { o.write(backupText.getBytes(StandardCharsets.UTF_8)); }
        emit("toast", "Copia guardada.");
      } else if (c == 4) {
        try (InputStream in = getContentResolver().openInputStream(i.getData())) { emit("restore", new String(all(in), StandardCharsets.UTF_8)); }
      }
    } catch (Exception e) { emit("toast", "No se pudo usar ese archivo."); }
  }

  static byte[] all(InputStream in) throws IOException {
    ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192];
    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
    return o.toByteArray();
  }

  static JSONObject json(BluetoothDevice d) {
    try { return new JSONObject().put("addr", d.getAddress()).put("name", d.getName() == null ? "" : d.getName()); }
    catch (JSONException e) { throw new IllegalStateException(e); }
  }

  boolean searching;
  final BroadcastReceiver rx = new BroadcastReceiver() {
    @Override public void onReceive(Context c, Intent i) {
      if (!searching) return;
      if (BluetoothDevice.ACTION_FOUND.equals(i.getAction())) {
        BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
        if (d != null && d.getName() != null) emit("found", json(d));
      } else { searching = false; emit("scanned", null); }
    }
  };

  // ---- conexión: junta la respuesta hasta el ">" que manda el ELM327 ----
  synchronized void drop() { Link l = link; link = null; if (l != null) l.close(); }
  synchronized boolean live(Link l) { return link == l; }
  void lost(Link l) { synchronized (this) { if (link != l) return; link = null; } l.close(); emit("closed", null); }

  abstract class Link {
    final StringBuilder buf = new StringBuilder();
    abstract void open();
    abstract void write(byte[] b) throws IOException;
    abstract void close();
    synchronized void got(byte[] b, int n) {
      for (int k = 0; k < n; k++) {
        char ch = (char) (b[k] & 0xff);
        if (ch == '>') { String s = buf.toString(); buf.setLength(0); if (live(this)) emit("rx", s); }
        else if (ch != 0) buf.append(ch);
      }
    }
    synchronized void reset() { buf.setLength(0); }
  }

  /** Bluetooth clásico (el más común en los ELM327 mini). */
  class Classic extends Link {
    final BluetoothDevice d; volatile BluetoothSocket s; volatile boolean closed;
    Classic(BluetoothDevice d) { this.d = d; }
    boolean attempt(int way) {
      try {
        s = way == 0 ? d.createRfcommSocketToServiceRecord(SPP)
          : way == 1 ? d.createInsecureRfcommSocketToServiceRecord(SPP)
          : (BluetoothSocket) d.getClass().getMethod("createRfcommSocket", int.class).invoke(d, 1);
        if (closed) return false;
        s.connect(); return true;
      } catch (Exception e) { shut(); return false; }
    }
    void open() {
      new Thread(() -> {
        boolean ok = false;
        for (int w = 0; w < 3 && !ok && !closed; w++) ok = attempt(w);
        if (!ok || closed) {
          shut();
          if (!closed && d.getType() != BluetoothDevice.DEVICE_TYPE_CLASSIC) {
            Link n = new Ble(d); boolean go;
            synchronized (Main.this) { go = link == this; if (go) link = n; }
            if (go) ui.post(n::open);
          } else lost(this);
          return;
        }
        emit("open", null);
        byte[] b = new byte[1024];
        try { InputStream in = s.getInputStream(); for (int n; (n = in.read(b)) >= 0; ) got(b, n); } catch (IOException e) { /* se cortó */ }
        lost(this);
      }).start();
    }
    void write(byte[] b) throws IOException { s.getOutputStream().write(b); }
    void shut() { try { if (s != null) s.close(); } catch (IOException e) { /* ya cerrado */ } }
    void close() { closed = true; shut(); }
  }

  /** Bluetooth de baja energía (BLE), usado por otras versiones. */
  class Ble extends Link {
    final BluetoothDevice d; BluetoothGatt g; BluetoothGattCharacteristic out;
    final ArrayDeque<byte[]> q = new ArrayDeque<>(); boolean busy, ready;
    Ble(BluetoothDevice d) { this.d = d; }
    void open() {
      g = d.connectGatt(Main.this, false, cb, BluetoothDevice.TRANSPORT_LE);
      ui.postDelayed(() -> { if (!ready) lost(this); }, 20000);
    }
    final BluetoothGattCallback cb = new BluetoothGattCallback() {
      @Override public void onConnectionStateChange(BluetoothGatt x, int st, int now) {
        if (now == BluetoothProfile.STATE_CONNECTED) x.discoverServices(); else if (now == BluetoothProfile.STATE_DISCONNECTED) lost(Ble.this);
      }
      @Override public void onServicesDiscovered(BluetoothGatt x, int st) {
        for (String id : new String[]{"fff0", "ffe0", "18f0", ""}) for (BluetoothGattService s : x.getServices()) {
          String u = s.getUuid().toString();
          if (id.isEmpty() ? u.startsWith("000018") : !u.startsWith("0000" + id)) continue;
          BluetoothGattCharacteristic in = null, w = null;
          for (BluetoothGattCharacteristic c : s.getCharacteristics()) {
            int p = c.getProperties();
            if (in == null && (p & (BluetoothGattCharacteristic.PROPERTY_NOTIFY | BluetoothGattCharacteristic.PROPERTY_INDICATE)) != 0) in = c;
            if ((p & (BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE)) != 0 && (w == null || w == in)) w = c;
          }
          if (in == null || w == null) continue;
          BluetoothGattDescriptor de = in.getDescriptor(CCC);
          if (de == null) continue;
          out = w; x.setCharacteristicNotification(in, true);
          de.setValue((in.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0 ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE : BluetoothGattDescriptor.ENABLE_INDICATION_VALUE);
          if (x.writeDescriptor(de)) return;
        }
        lost(Ble.this);
      }
      @Override public void onDescriptorWrite(BluetoothGatt x, BluetoothGattDescriptor de, int st) {
        if (st != BluetoothGatt.GATT_SUCCESS) { lost(Ble.this); return; }
        ready = true; emit("open", null);
      }
      @Override public void onCharacteristicChanged(BluetoothGatt x, BluetoothGattCharacteristic c) { byte[] v = c.getValue(); if (v != null) got(v, v.length); }
      @Override public void onCharacteristicWrite(BluetoothGatt x, BluetoothGattCharacteristic c, int st) { synchronized (q) { busy = false; } pump(); }
    };
    void pump() {
      synchronized (q) {
        if (busy || q.isEmpty()) return;
        out.setValue(q.poll());
        out.setWriteType((out.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0 ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
        busy = g.writeCharacteristic(out);
      }
    }
    void write(byte[] b) { synchronized (q) { for (int i = 0; i < b.length; i += 20) q.add(Arrays.copyOfRange(b, i, Math.min(b.length, i + 20))); } pump(); }
    void close() { if (g != null) { g.disconnect(); g.close(); } }
  }

  class Bridge {
    AtomicFile file(String n) { return new AtomicFile(new File(getFilesDir(), "grab".equals(n) ? "grab.json" : "taller.json")); }
    File keyFile() { return new File(getNoBackupFilesDir(), "ia.key"); }
    SharedPreferences prefs() { return getSharedPreferences("p", MODE_PRIVATE); }
    @JavascriptInterface public String load(String n) { try { return new String(file(n).readFully(), StandardCharsets.UTF_8); } catch (IOException e) { return ""; } }
    @JavascriptInterface public synchronized boolean save(String n, String s) {
      AtomicFile f = file(n); FileOutputStream o = null;
      try { o = f.startWrite(); o.write(s.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); return true; }
      catch (IOException e) { if (o != null) f.failWrite(o); return false; }
    }
    @JavascriptInterface public String getPref(String k) { return prefs().getString(k, ""); }
    @JavascriptInterface public void setPref(String k, String v) { prefs().edit().putString(k, v).apply(); }
    @JavascriptInterface public void copy(String s) { ui.post(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Taller", s))); }
    @JavascriptInterface public void open(String u) { ui.post(() -> Main.this.open(u)); }
    @JavascriptInterface public String paired() {
      JSONArray a = new JSONArray();
      if (bt != null && (Build.VERSION.SDK_INT < 31 || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED))
        for (BluetoothDevice d : bt.getBondedDevices()) a.put(json(d));
      return a.toString();
    }
    @JavascriptInterface public void discover() {
      ui.post(() -> withBluetooth(() -> {
        drop();
        for (BluetoothDevice d : bt.getBondedDevices()) emit("found", json(d));
        bt.cancelDiscovery();
        ui.postDelayed(() -> { searching = true; if (!bt.startDiscovery()) { searching = false; emit("scanned", null); } }, 300);
      }));
    }
    @JavascriptInterface public void connect(String addr) {
      ui.post(() -> withBluetooth(() -> {
        searching = false; bt.cancelDiscovery(); drop();
        BluetoothDevice d;
        try { d = bt.getRemoteDevice(addr); } catch (IllegalArgumentException e) { emit("closed", null); return; }
        Link l = d.getType() == BluetoothDevice.DEVICE_TYPE_LE ? new Ble(d) : new Classic(d);
        synchronized (Main.this) { link = l; }
        l.open();
      }));
    }
    @JavascriptInterface public void send(String c) {
      Link l; synchronized (Main.this) { l = link; }
      if (l == null || !c.matches("[A-Z0-9]{2,12}")) return;
      l.reset();
      try { l.write((c + "\r").getBytes(StandardCharsets.US_ASCII)); } catch (IOException e) { lost(l); }
    }
    @JavascriptInterface public void close() { ui.post(() -> { afterPermission = null; if (searching) { searching = false; bt.cancelDiscovery(); } drop(); }); }
    /** Barras del teléfono del mismo color que la pantalla. */
    @JavascriptInterface public void bar(boolean dark) {
      ui.post(() -> {
        android.view.Window w = getWindow();
        w.setStatusBarColor(dark ? 0xFF4A0D12 : 0xFFF5F2F0);
        w.setNavigationBarColor(dark ? 0xFF1C0E10 : 0xFFFFFFFF);
        w.getDecorView().setSystemUiVisibility(dark ? 0 : android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web.setBackgroundColor(dark ? 0xFF120809 : 0xFFF5F2F0);
      });
    }
    @JavascriptInterface public boolean iaHas() { return keyFile().length() > 0; }
    /** Guarda la clave de Gemini fuera de las copias de seguridad. La página puede ponerla o quitarla, pero no leerla. */
    @JavascriptInterface public void iaKey(String k) {
      if (k.isEmpty()) { keyFile().delete(); return; }
      if (!k.matches("[A-Za-z0-9._-]{20,200}")) return;
      try (FileOutputStream o = new FileOutputStream(keyFile())) { o.write(k.getBytes(StandardCharsets.US_ASCII)); } catch (IOException e) { emit("toast", "No se pudo guardar la clave."); }
    }
    private final java.util.concurrent.ConcurrentHashMap<String, java.net.HttpURLConnection> iaVivas = new java.util.concurrent.ConcurrentHashMap<>();
    /** Pregunta a Gemini y manda la respuesta conforme llega. La dirección está fija aquí, para que la clave no se pueda mandar a otro lado. */
    @JavascriptInterface public void ia(String id, String body) {
      new Thread(() -> {
        int st = 0; StringBuilder t = new StringBuilder();
        java.net.HttpURLConnection h = null;
        try {
          String key; try (InputStream in = new FileInputStream(keyFile())) { key = new String(all(in), StandardCharsets.US_ASCII); }
          h = (java.net.HttpURLConnection) new java.net.URL("https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse").openConnection();
          iaVivas.put(id, h);
          h.setRequestMethod("POST"); h.setDoOutput(true); h.setInstanceFollowRedirects(false);
          h.setConnectTimeout(12000); h.setReadTimeout(40000);
          h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("x-goog-api-key", key); h.setRequestProperty("Api-Revision", "2026-05-20");
          try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
          int code = h.getResponseCode();
          InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
          if (in != null) try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(in, StandardCharsets.UTF_8))) {
            for (String l; (l = r.readLine()) != null; ) {
              if (code == 200 && l.startsWith("data:")) iaEmit(new JSONObject().put("id", id).put("data", l.substring(5).trim()));
              else if (!l.isEmpty() && !l.startsWith("event:") && t.length() < 200000) t.append(l).append('\n');
            }
          }
          st = code;
        } catch (java.net.SocketTimeoutException e) { st = -1; }
        catch (IOException | JSONException e) { st = 0; }
        finally { if (h != null) h.disconnect(); }
        /* Si se canceló con iaStop, ya no está en la lista y no se avisa */
        if (h == null || iaVivas.remove(id) != null) try { iaEmit(new JSONObject().put("id", id).put("status", st).put("body", t.toString())); } catch (JSONException e) { /* no pasa */ }
      }).start();
    }
    private void iaEmit(JSONObject o) { emit("ia", o); }
    @JavascriptInterface public void iaStop(String id) {
      java.net.HttpURLConnection h = iaVivas.remove(id);
      if (h != null) new Thread(h::disconnect).start();
    }
    /** Consulta la base pública de la NHTSA. Solo acepta los 11 caracteres que describen el modelo. */
    @JavascriptInterface public void vin(String v) {
      if (!v.matches("[A-HJ-NPR-Z0-9]{11}")) return;
      new Thread(() -> {
        String t = "";
        java.net.HttpURLConnection h = null;
        try {
          h = (java.net.HttpURLConnection) new java.net.URL("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/" + v + "?format=json").openConnection();
          h.setConnectTimeout(12000); h.setReadTimeout(15000);
          if (h.getResponseCode() == 200) try (InputStream in = h.getInputStream()) { t = new String(all(in), StandardCharsets.UTF_8); }
        } catch (IOException e) { t = ""; } finally { if (h != null) h.disconnect(); }
        try { emit("vin", new JSONObject().put("q", v).put("t", t)); } catch (JSONException e) { /* no pasa */ }
      }).start();
    }
    @JavascriptInterface public void updState() { upd.state(); }
    @JavascriptInterface public void updDownload() { ui.post(upd::download); }
    @JavascriptInterface public void updCancel() { upd.cancel(); }
    @JavascriptInterface public void updInstall() { ui.post(() -> upd.install(true)); }
    /** Mientras se ve el tablero, la pantalla no se apaga. */
    @JavascriptInterface public void awake(boolean on) {
      ui.post(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
    }
    @JavascriptInterface public void dictate(String field) {
      dictField = field;
      ui.post(() -> {
        try { startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-MX").putExtra(RecognizerIntent.EXTRA_PROMPT, "Di qué falla tiene el auto"), 5); }
        catch (ActivityNotFoundException e) { emit("toast", "Este teléfono no tiene dictado. Usa el micrófono del teclado."); }
      });
    }
    @JavascriptInterface public void backup(String s) {
      backupText = s;
      ui.post(() -> startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "mi-taller-copia.json"), 3));
    }
    @JavascriptInterface public void restore() {
      ui.post(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 4));
    }
  }
}
