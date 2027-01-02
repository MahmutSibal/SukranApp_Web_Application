package com.sukranapp.sukran_staff

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.net.URL
import java.security.MessageDigest
import javax.net.ssl.HttpsURLConnection

class MainActivity : FlutterActivity() {
    private val repo = "https://github.com/MahmutSibal/SukranApp_Web_Application/releases/download/"
    private val apk get() = File(cacheDir,"staff-update/release.apk")
    @Suppress("DEPRECATION")
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger,"sukran/releases").setMethodCallHandler { call, result ->
            when(call.method) {
                "version" -> result.success(packageManager.getPackageInfo(packageName,0).versionCode)
                "download" -> Thread {
                    try {
                        val code = requireNotNull(call.argument<Int>("code"))
                        val digest = requireNotNull(call.argument<String>("digest"))
                        val url = URL(repo+"android-$code/sukran-$code.apk")
                        val conn = url.openConnection() as HttpsURLConnection
                        conn.connectTimeout=15000
                        conn.readTimeout=30000
                        val hash = MessageDigest.getInstance("SHA-256")
                        apk.parentFile!!.mkdirs()
                        try {
                            require(conn.responseCode==200 && conn.url.protocol=="https")
                            conn.inputStream.use { input ->
                                apk.outputStream().use { out ->
                                    val buf=ByteArray(65536)
                                    var total=0L
                                    while(true) {
                                        val size=input.read(buf)
                                        if(size<0)break
                                        total+=size
                                        require(total<=250000000)
                                        hash.update(buf,0,size)
                                        out.write(buf,0,size)
                                    }
                                }
                            }
                        } finally {conn.disconnect()}
                        val actual = hash.digest().joinToString("") { "%02x".format(it) }
                        require("sha256:$actual"==digest)
                        val pm=packageManager
                        val self=pm.getPackageInfo(packageName,PackageManager.GET_SIGNATURES)
                        val incoming=requireNotNull(pm.getPackageArchiveInfo(apk.path,PackageManager.GET_SIGNATURES))
                        require(incoming.packageName==packageName && incoming.versionCode==code && code>self.versionCode)
                        require(!self.signatures.isNullOrEmpty() && self.signatures.contentEquals(incoming.signatures))
                        runOnUiThread {result.success(true)}
                    } catch(e:Exception) {
                        apk.delete()
                        runOnUiThread {result.error("download","Paket indirilemedi veya imza doğrulanamadı.",null)}
                    }
                }.start()
                "install" -> try {
                    require(apk.exists())
                    if(Build.VERSION.SDK_INT>=26 && !packageManager.canRequestPackageInstalls()) {
                        startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:$packageName")))
                        result.success(false)
                    } else {
                        val uri=FileProvider.getUriForFile(this,"$packageName.updates",apk)
                        startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                        result.success(true)
                    }
                } catch(e:Exception){result.error("install","Kurulum başlatılamadı.",null)}
                else -> result.notImplemented()
            }
        }
    }
}
