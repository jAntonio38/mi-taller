package app.mitaller.ordenes;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.provider.Settings;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Actualiza Mi taller desde la propia app, como en Numilandia: baja el APK publicado, comprueba que sea
 * Mi taller, más nuevo y con la misma firma, y abre el instalador de Android (que siempre pide confirmar).
 * La dirección está fija aquí: la página no puede pedir que se instale otra cosa.
 */
class Updater {
  static final String APK_URL = "https://github.com/jAntonio38/mi-taller/releases/latest/download/MiTaller.apk";
  static final int ALLOW = 6;
  private static final long MAX_BYTES = 50L * 1024 * 1024;
  private static final int TRIES = 4;
  private static final ExecutorService worker = Executors.newSingleThreadExecutor();
  private static volatile boolean busy, cancelled;

  interface Out { void emit(JSONObject o); }
  private final Activity a;
  private final Out out;

  Updater(Activity a, Out out) {
    this.a = a; this.out = out;
    worker.execute(() -> { File f = apk(a); if (f.exists() && problem(a, f) != null) f.delete(); part(a).delete(); });
  }

  static File apk(Context c) { return new File(new File(c.getCacheDir(), "actualizacion"), "MiTaller.apk"); }
  static File part(Context c) { return new File(new File(c.getCacheDir(), "actualizacion"), "MiTaller.apk.parte"); }

  private void tell(String step, Object... kv) {
    try {
      JSONObject o = new JSONObject().put("step", step);
      for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]);
      out.emit(o);
    } catch (JSONException e) { throw new IllegalStateException(e); }
  }

  /** Qué tiene de malo el archivo, o null si se puede instalar encima de esta app. */
  @SuppressWarnings("deprecation")
  static String problem(Context c, File f) {
    PackageManager pm = c.getPackageManager();
    PackageInfo mine, its = pm.getPackageArchiveInfo(f.getPath(), PackageManager.GET_SIGNATURES);
    try { mine = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES); } catch (PackageManager.NameNotFoundException e) { return "No se pudo comprobar"; }
    if (its == null) return "La descarga está dañada";
    if (!mine.packageName.equals(its.packageName)) return "El archivo no es Mi taller";
    if (its.versionCode <= mine.versionCode) return "Ya tienes esa versión";
    // Sin firma legible no se rechaza aquí: Android la compara igualmente al instalar.
    if (its.signatures != null && its.signatures.length > 0 && !set(mine.signatures).equals(set(its.signatures))) return "La firma no es la de Mi taller";
    return null;
  }
  private static HashSet<Signature> set(Signature[] s) { return s == null ? new HashSet<>() : new HashSet<>(Arrays.asList(s)); }

  @SuppressWarnings("deprecation")
  private int ready() {
    File f = apk(a);
    if (busy || !f.exists() || problem(a, f) != null) return 0;
    return a.getPackageManager().getPackageArchiveInfo(f.getPath(), 0).versionCode;
  }

  /** ¿Quedó una versión descargada sin instalar? */
  void state() { worker.execute(() -> { int v = ready(); if (v > 0) tell("ready", "version", v); }); }
  void cancel() { cancelled = true; }

  void download() {
    if (busy) return;
    busy = true; cancelled = false;
    tell("downloading", "got", 0, "total", 0);
    worker.execute(() -> {
      File p = part(a), done = apk(a);
      try {
        File dir = p.getParentFile();
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Sin espacio para la descarga");
        p.delete();
        fetch(p);
        String bad = problem(a, p);
        if (bad != null) throw new IOException(bad);
        done.delete();
        if (!p.renameTo(done)) throw new IOException("No se pudo guardar la descarga");
        busy = false;
        tell("ready", "version", ready());
        a.runOnUiThread(() -> { if (a.hasWindowFocus()) install(false); });
      } catch (Exception e) {
        busy = false; p.delete();
        if (cancelled) tell("idle");
        else tell("failed", "why", e instanceof java.net.UnknownHostException || e instanceof java.net.SocketException || e instanceof java.net.SocketTimeoutException ? "No hay buena conexión a internet" : e.getMessage() == null ? "Falló la descarga" : e.getMessage());
      }
    });
  }

  /** Baja el archivo; si la conexión se corta, sigue donde iba. */
  private void fetch(File to) throws IOException {
    IOException last = new IOException("cancelada");
    for (int i = 0; i < TRIES && !cancelled; i++) {
      long have = to.length();
      HttpURLConnection h = (HttpURLConnection) new URL(APK_URL).openConnection();
      try {
        h.setConnectTimeout(15000); h.setReadTimeout(20000);
        h.setRequestProperty("Accept-Encoding", "identity");
        if (have > 0) h.setRequestProperty("Range", "bytes=" + have + "-");
        int code = h.getResponseCode();
        if (code != 200 && code != 206) throw new IOException("El servidor respondió " + code);
        boolean follow = code == 206 && have > 0;
        long got = follow ? have : 0, len = h.getContentLengthLong(), total = len < 0 ? -1 : got + len, told = 0;
        try (InputStream in = h.getInputStream(); FileOutputStream o = new FileOutputStream(to, follow)) {
          byte[] b = new byte[16384];
          for (int n; (n = in.read(b)) > 0; ) {
            if (cancelled) throw new IOException("cancelada");
            o.write(b, 0, n); got += n;
            if (got > MAX_BYTES) throw new IOException("El archivo es demasiado grande");
            long now = System.currentTimeMillis();
            if (now - told > 120) { told = now; tell("progress", "got", got, "total", total); }
          }
        }
        if (total > 0 && got < total) throw new IOException("Se cortó la conexión");
        return;
      } catch (IOException e) {
        last = e;
        if (!cancelled && i < TRIES - 1) try { Thread.sleep(1500L * (i + 1)); } catch (InterruptedException x) { Thread.currentThread().interrupt(); }
      } finally { h.disconnect(); }
    }
    throw last;
  }

  /** Abre el instalador. La primera vez hace falta permiso: con ask se abre el ajuste; sin él, solo se avisa. */
  void install(boolean ask) {
    if (a.getPackageManager().canRequestPackageInstalls()) { open(); return; }
    worker.execute(() -> { int v = ready(); if (v > 0) tell("ready", "version", v, "blocked", true); else tell("failed", "why", "Falta la descarga"); });
    if (ask) try { a.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())), ALLOW); }
    catch (Exception e) { tell("failed", "why", "No se pudo abrir el permiso"); }
  }
  void allowed() { if (a.getPackageManager().canRequestPackageInstalls()) open(); }

  private void open() {
    worker.execute(() -> {
      File f = apk(a);
      // Se vuelve a mirar justo antes: solo se abre lo que esta app comprobó.
      String bad = f.exists() ? problem(a, f) : "Falta la descarga";
      if (bad != null) { f.delete(); tell("failed", "why", bad); return; }
      tell("ready", "version", ready());
      a.runOnUiThread(() -> {
        try {
          a.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse("content://" + a.getPackageName() + ".apk/MiTaller.apk"), "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (Exception e) { tell("failed", "why", "No se pudo abrir el instalador"); }
      });
    });
  }
}
